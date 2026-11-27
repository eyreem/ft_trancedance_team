import { NotificationsService } from "../notifications/notifications.service.js";
import { CampusChanges } from "../bookings/campus-changes.js";
import { Injectable } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import type { ErrorDetail } from "../common/errors/error-response.js";
import { ImportRoomDto } from "./room-input.dto.js";

const COLUMNS = [
  "id",
  "name",
  "type",
  "capacity",
  "location",
  "active",
  "equipment",
];
export const MAX_IMPORT_BYTES = 1024 * 1024;

@Injectable()
export class RoomTransferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: CampusChanges,
    private readonly notifications: NotificationsService,
  ) {}

  async importRooms(payload: unknown, file?: Express.Multer.File) {
    let records: unknown;
    if (file) {
      if (payload && Object.keys(payload).length)
        this.invalid("Send a file or a JSON body, not both");
      records = this.readFile(file);
    } else {
      records = payload;
    }
    if (records && !Array.isArray(records) && typeof records === "object") {
      if (Object.keys(records).length !== 1 || !("rooms" in records))
        this.invalid(
          "JSON must be a room array or an object containing only rooms",
        );
      records = (records as { rooms: unknown }).rooms;
    }
    if (!Array.isArray(records) || records.length < 1 || records.length > 500) {
      this.invalid("Import between 1 and 500 room records");
    }

    const details: ErrorDetail[] = [];
    const rows: ImportRoomDto[] = [];
    const ids = new Set<string>();
    for (const [index, raw] of (records as unknown[]).entries()) {
      const field = `rows[${index + 1}]`;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        details.push({
          field,
          rule: "object",
          message: "Each row must be an object",
        });
        continue;
      }
      for (const key of Object.keys(raw)) {
        if (!COLUMNS.includes(key))
          details.push({
            field: `${field}.${key}`,
            rule: "whitelist",
            message: "Unknown room field",
          });
      }
      const row = plainToInstance(ImportRoomDto, raw);
      const errors = await validate(row, {
        whitelist: true,
        forbidNonWhitelisted: true,
        forbidUnknownValues: true,
      });
      for (const error of errors) {
        for (const [rule, message] of Object.entries(error.constraints ?? {})) {
          details.push({ field: `${field}.${error.property}`, rule, message });
        }
      }
      if (row.id && ids.has(row.id))
        details.push({
          field: `${field}.id`,
          rule: "unique",
          message: "Duplicate ID in this import",
        });
      if (row.id) ids.add(row.id);
      rows.push(row);
    }
    if (details.length)
      throw new AppException(
        400,
        ErrorCode.VALIDATION_ERROR,
        "No rooms were imported; correct the row errors",
        details,
      );

    // Validate every row before writing anything. IDs make exported files
    // reimportable; records without an ID receive a new UUID.
    const prepared = rows
      .map(({ id, name, type, capacity, location, active, equipment }) => ({
        id: id ?? randomUUID(),
        name,
        type,
        capacity,
        location,
        active,
        equipment,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
    const batch = await this.prisma.$transaction(
      async (tx) => {
        const result = [];
        for (const { id, ...data } of prepared) {
          result.push(
            await tx.room.upsert({
              where: { id },
              create: { id, ...data },
              update: data,
            }),
          );
        }
        const recipients = await this.notifications.notifyAdmins(
          tx,
          "Rooms imported",
          `${result.length} room records were imported.`,
          {
            type: "rooms.imported",
            targetType: "room",
            data: { imported: result.length },
          },
        );
        return { rooms: result, recipients };
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
    const { rooms, recipients } = batch;
    this.notifications.publishFor(recipients);
    for (const room of rooms)
      this.events.publish({ kind: "room.changed", roomId: room.id });
    return { imported: rooms.length, rooms };
  }

  async exportRooms(format: "json" | "csv") {
    const rooms = await this.prisma.room.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });
    if (format === "json") return JSON.stringify(rooms, null, 2);
    return stringify(
      rooms.map((room) => ({
        ...room,
        equipment: JSON.stringify(room.equipment),
      })),
      {
        columns: COLUMNS,
        header: true,
        bom: true,
        escape_formulas: true,
        cast: { boolean: (value) => String(value) },
      },
    );
  }

  private readFile(file: Express.Multer.File): unknown {
    if (file.size > MAX_IMPORT_BYTES)
      this.invalid("The import file must be 1 MiB or smaller");
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        file.buffer,
      );
      if (extname(file.originalname).toLowerCase() === ".json")
        return JSON.parse(text);
      if (extname(file.originalname).toLowerCase() !== ".csv")
        this.invalid("Upload a .json or .csv file");
      const rows: Record<string, string>[] = parse(text, {
        bom: true,
        skip_empty_lines: true,
        max_record_size: MAX_IMPORT_BYTES,
        columns: (headers: string[]) => {
          if (
            new Set(headers).size !== headers.length ||
            headers.some((header) => !COLUMNS.includes(header))
          ) {
            this.invalid(
              "CSV headers must be unique and use the documented room columns",
            );
          }
          return headers;
        },
      });
      return rows.map((row) => {
        const data: Record<string, unknown> = { ...row };
        if (row.id === "") delete data.id;
        if (row.capacity !== undefined)
          data.capacity = /^\d+$/.test(row.capacity)
            ? Number(row.capacity)
            : row.capacity;
        if (row.active !== undefined)
          data.active =
            row.active === "true"
              ? true
              : row.active === "false"
                ? false
                : row.active;
        if (row.equipment !== undefined) {
          try {
            data.equipment = JSON.parse(row.equipment);
          } catch {
            data.equipment = row.equipment;
          } // The validator reports the row/field.
        }
        return data;
      });
    } catch (error) {
      if (error instanceof AppException) throw error;
      this.invalid(
        "Cannot parse the file; check UTF-8 encoding and JSON or CSV syntax",
      );
    }
  }

  private invalid(message: string): never {
    throw new AppException(400, ErrorCode.VALIDATION_ERROR, message);
  }
}
