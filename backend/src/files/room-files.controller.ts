import {
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { basename, extname } from "node:path";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { CurrentUser, Roles } from "../auth/decorators.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { SessionGuard } from "../auth/session.guard.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { PrismaService } from "../prisma.service.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { recordAudit } from "../common/audit-log.js";
import { CampusChanges } from "../bookings/campus-changes.js";

const metadata = {
  id: true,
  roomId: true,
  name: true,
  type: true,
  size: true,
  createdAt: true,
} as const;
const maxSize = 10 * 1024 * 1024;
const maxFilesPerRoom = 25;
const maxRoomStorageBytes = 100 * 1024 * 1024;
const mime: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".pdf": "application/pdf",
};

function describe(file: { id: string; roomId: string }) {
  return { ...file, url: `/rooms/${file.roomId}/files/${file.id}` };
}

async function validatedContent(file?: Express.Multer.File) {
  const name = basename((file?.originalname ?? "").replaceAll("\\", "/"))
    .replace(/\p{Cc}/gu, "")
    .slice(0, 200);
  const type = mime[extname(name).toLowerCase()];
  if (!file?.buffer.length || !type || type !== file.mimetype) {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Expected a JPEG, PNG or PDF file",
    );
  }
  let content = file.buffer;
  try {
    if (type === "application/pdf") {
      if (content.toString("ascii", 0, 5) !== "%PDF-") throw new Error();
      const document = await PDFDocument.load(content, {
        throwOnInvalidObject: true,
      });
      if (!document.getPageCount()) throw new Error();
    } else {
      const image = sharp(content, {
        limitInputPixels: 16_000_000,
        failOn: "warning",
      });
      const format = type === "image/png" ? "png" : "jpeg";
      if ((await image.metadata()).format !== format) throw new Error();
      content = await image.toFormat(format).toBuffer();
    }
  } catch {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "File contents are invalid or unsupported",
    );
  }
  if (content.length > maxSize)
    throw new AppException(
      413,
      ErrorCode.VALIDATION_ERROR,
      "File exceeds 10 MiB",
    );
  return { name, type, size: content.length, content: new Uint8Array(content) };
}

@Controller("rooms/:roomId/files")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
export class RoomFilesController {
  constructor(
    private readonly db: PrismaService,
    private readonly rooms: RoomsService,
    private readonly notifications: NotificationsService,
    private readonly changes: CampusChanges,
  ) {}

  @Get()
  async list(
    @Param("roomId") roomId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.rooms.findVisibleRoom(roomId, user.role);
    return (
      await this.db.roomFile.findMany({
        where: { roomId },
        select: metadata,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      })
    ).map(describe);
  }

  @Post()
  @Roles("ADMIN")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: maxSize, files: 1, fields: 0 },
    }),
  )
  async upload(
    @Param("roomId") roomId: string,
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const room = await this.rooms.findVisibleRoom(roomId, user.role);
    const data = await validatedContent(file);
    const result = await this.db.$transaction(async (tx) => {
      const [open] = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Room" WHERE "id" = ${roomId} AND "deletedAt" IS NULL FOR UPDATE`;
      if (!open)
        throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
      const usage = await tx.roomFile.aggregate({
        where: { roomId },
        _count: { _all: true },
        _sum: { size: true },
      });
      if (
        usage._count._all >= maxFilesPerRoom ||
        (usage._sum.size ?? 0) + data.size > maxRoomStorageBytes
      ) {
        throw new AppException(
          409,
          ErrorCode.FILE_QUOTA_EXCEEDED,
          "Room file storage quota has been reached",
        );
      }
      const created = await tx.roomFile.create({
        data: { ...data, roomId, uploadedBy: user.id },
        select: metadata,
      });
      await recordAudit(tx, {
        actorId: user.id,
        action: "room_file.uploaded",
        targetType: "room_file",
        targetId: created.id,
        after: {
          roomId,
          name: created.name,
          type: created.type,
          size: created.size,
        },
      });
      const recipients = await this.notifications.notifyAdmins(
        tx,
        "Room file uploaded",
        `${created.name} was added to ${room.name}.`,
        {
          type: "room-file.created",
          targetType: "room",
          targetId: roomId,
          data: { roomName: room.name, fileName: created.name },
        },
        user.id,
      );
      return { file: created, recipients };
    });
    this.notifications.publishFor(result.recipients);
    this.changes.publish({ kind: "room.changed", roomId });
    return describe(result.file);
  }

  @Get(":id")
  @Header("X-Content-Type-Options", "nosniff")
  @Header("Content-Security-Policy", "sandbox; default-src 'none'")
  @Header("Cache-Control", "private, no-store")
  async read(
    @Param("roomId") roomId: string,
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.db.roomFile.findFirst({
      where: {
        id,
        roomId,
        room: user.role === "ADMIN" ? {} : { active: true },
      },
      select: { content: true, type: true, size: true },
    });
    if (!file)
      throw new AppException(404, ErrorCode.NOT_FOUND, "File not found");
    res.setHeader("Content-Disposition", "inline");
    return new StreamableFile(Buffer.from(file.content), {
      type: file.type,
      length: file.size,
    });
  }

  @Delete(":id")
  @Roles("ADMIN")
  async remove(
    @Param("roomId") roomId: string,
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const removed = await this.db.$transaction(async (tx) => {
      const file = await tx.roomFile.findFirst({
        where: { id, roomId },
        select: metadata,
      });
      if (!file) return null;
      await tx.roomFile.delete({ where: { id } });
      await recordAudit(tx, {
        actorId: user.id,
        action: "room_file.deleted",
        targetType: "room_file",
        targetId: id,
        before: { roomId, name: file.name, type: file.type, size: file.size },
      });
      const recipients = await this.notifications.notifyAdmins(
        tx,
        "Room file deleted",
        `${file.name} was removed from a room.`,
        {
          type: "room-file.deleted",
          targetType: "room",
          targetId: roomId,
          data: { fileName: file.name },
        },
        user.id,
      );
      return { recipients };
    });
    if (!removed)
      throw new AppException(404, ErrorCode.NOT_FOUND, "File not found");
    this.notifications.publishFor(removed.recipients);
    this.changes.publish({ kind: "room.changed", roomId });
    return { id };
  }
}
