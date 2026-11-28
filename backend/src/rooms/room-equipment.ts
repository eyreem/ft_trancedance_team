import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";

export function normalizeEquipment(values: string[]): string[] {
  return [
    ...new Set(
      values.map((value) => {
        const name = value.trim();
        const normalized = name
          .toLowerCase()
          .replaceAll("-", "")
          .replaceAll(" ", "");
        if (normalized === "wifi") return "wifi";
        if (["power", "powersockets", "sockets"].includes(normalized))
          return "power";
        return name;
      }),
    ),
  ];
}

export function equipmentComplete(equipment: string[]): boolean {
  const values = normalizeEquipment(equipment);
  return values.includes("wifi") && values.includes("power");
}

export function assertRoomEquipment(equipment: string[]) {
  if (!equipmentComplete(equipment))
    throw new AppException(
      409,
      ErrorCode.ROOM_SETUP_INCOMPLETE,
      "Room equipment must include Wi-Fi and power sockets before this room can be booked",
    );
}
