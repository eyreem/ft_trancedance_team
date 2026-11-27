import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { RegisterDto } from "./register.dto.js";

describe("RegisterDto", () => {
  const validRequest = {
    fullName: "Amina Example",
    email: "amina@example.com",
    password: "StrongPassword123!",
    acceptedTerms: true,
  };

  it("accepts the frontend registration contract and normalizes the full name", async () => {
    const dto = plainToInstance(RegisterDto, {
      ...validRequest,
      fullName: "  Amina   Example  ",
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.fullName).toBe("Amina Example");
  });

  it("requires a display name and explicit true consent", async () => {
    const dto = plainToInstance(RegisterDto, {
      ...validRequest,
      fullName: "  ",
      acceptedTerms: false,
    });

    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(["fullName", "acceptedTerms"]),
    );
  });
});
