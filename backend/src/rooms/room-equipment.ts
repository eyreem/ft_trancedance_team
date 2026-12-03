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
