import { roomAndBookingManagers } from "../auth/authorization-permissions.js";
import { Controller, Delete, Get, Header, Param, Post, Req, Res, StreamableFile,
  UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { ApiBody, ApiConsumes, ApiCookieAuth, ApiOperation, ApiParam, ApiTags,
} from "@nestjs/swagger";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { basename, extname } from "node:path";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { Roles } from "../auth/auth.decorators.js";
import type { AuthenticatedRequest } from "../auth/session.guard.js";
import { SessionGuard } from "../auth/session.guard.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../shared/errors/app.exception.js";
import { ErrorCode } from "../shared/errors/error-codes.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { CampusChanges } from "../shared/events/campus-changes.js";

const maxSize = 10 * 1024 * 1024;
const mime: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".pdf": "application/pdf",
};

function checkKind(kind: string) {
  if (kind !== "image" && kind !== "pdf")
    throw new AppException(404, ErrorCode.NOT_FOUND, "Room media not found");
}

async function validatedContent(kind: string, file?: Express.Multer.File) {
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
  if (
    (kind === "pdf" && type !== "application/pdf") ||
    (kind === "image" && type === "application/pdf")
  )
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Choose an image for Photo or a PDF for Instructions",
    );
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

@ApiTags("room-media")
@ApiCookieAuth()
@ApiParam({ name: "kind", enum: ["image", "pdf"] })
@Controller("rooms/:roomId/media")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
export class RoomMediaController {
  constructor(
    private readonly db: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly changes: CampusChanges,
  ) { }

  @Post(":kind")
  @ApiOperation({
    summary: "Upload or replace the room photo or instructions PDF",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["file"],
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @Roles(...roomAndBookingManagers)
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: maxSize, files: 1, fields: 0 },
    }),
  )
  async upload(
    @Param("roomId") roomId: string,
    @Param("kind") kind: string,
    @UploadedFile() input?: Express.Multer.File,
  ) {
    checkKind(kind);
    const file = await validatedContent(kind, input);
    const result = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${roomId} FOR UPDATE`;
      const room = await tx.room.findUnique({
        where: { id: roomId, deletedAt: null },
        select: { name: true, imageType: true, pdfName: true },
      });
      if (!room)
        throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
      const exists = kind === "image" ? room.imageType : room.pdfName;
      await tx.room.update({
        where: { id: roomId },
        data:
          kind === "image"
            ? { image: file.content, imageType: file.type }
            : { pdf: file.content, pdfName: file.name },
      });
      const recipients = await this.notifications.notifyStaff(tx, {
        type: exists ? "room-file.updated" : "room-file.created",
        data: { roomName: room.name, fileName: file.name },
      });
      return { recipients };
    });
    this.notifications.publishFor(result.recipients);
    this.changes.publish({ kind: "room.changed", roomId });
    return { roomId, kind, name: file.name, type: file.type, size: file.size };
  }

  @Get(":kind")
  @Header("X-Content-Type-Options", "nosniff")
  @Header("Content-Security-Policy", "sandbox allow-scripts; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; connect-src 'self'")
  @Header("Cache-Control", "private, no-store")
  async read(
    @Param("roomId") roomId: string,
    @Param("kind") kind: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    checkKind(kind);
    const room = await this.db.room.findFirst({
      where: {
        id: roomId,
        deletedAt: null,
        active: roomAndBookingManagers.includes(request.user!.role) ? undefined : true,
      },
      select: {
        image: kind === "image",
        imageType: kind === "image",
        pdf: kind === "pdf",
      },
    });
    const content = kind === "image" ? room?.image : room?.pdf;
    if (!content)
      throw new AppException(404, ErrorCode.NOT_FOUND, "Room media not found");
    response.setHeader("Content-Disposition", "inline");
    return new StreamableFile(Buffer.from(content), {
      type: kind === "image" ? room!.imageType! : "application/pdf",
      length: content.length,
    });
  }

  @Delete(":kind")
  @Roles(...roomAndBookingManagers)
  async remove(@Param("roomId") roomId: string, @Param("kind") kind: string) {
    checkKind(kind);
    const recipients = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${roomId} FOR UPDATE`;
      const room = await tx.room.findUnique({
        where: { id: roomId, deletedAt: null },
        select: { name: true, imageType: true, pdfName: true },
      });
      if (!room || !(kind === "image" ? room.imageType : room.pdfName))
        throw new AppException(
          404,
          ErrorCode.NOT_FOUND,
          "Room media not found",
        );
      await tx.room.update({
        where: { id: roomId },
        data:
          kind === "image"
            ? { image: null, imageType: null }
            : { pdf: null, pdfName: null },
      });
      return this.notifications.notifyStaff(tx, {
        type: "room-file.deleted",
        data: {
          roomName: room.name,
          fileName: kind === "image" ? room.name : room.pdfName,
        },
      });
    });
    this.notifications.publishFor(recipients);
    this.changes.publish({ kind: "room.changed", roomId });
    return { roomId, kind };
  }
}
