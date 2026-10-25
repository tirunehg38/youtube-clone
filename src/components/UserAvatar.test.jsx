import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import UserAvatar, { nameInitials } from "./UserAvatar";

test("uses first name and father's name initials, including non-Latin names", () => {
  expect(nameInitials("  Abel   Tesfaye Mekonnen ")).toBe("AT");
  expect(nameInitials("ሀና ተስፋ")).toBe("ሀተ");
  expect(nameInitials("Abel")).toBe("A");
  expect(nameInitials("")).toBe("?");
  render(<UserAvatar name="Abel Tesfaye" />);
  expect(screen.getByRole("img", { name: "Abel Tesfaye profile initials" }).textContent).toBe("AT");
});

test("displays an uploaded photo and falls back to initials for broken photos", () => {
  const { rerender } = render(<UserAvatar name="Abel Tesfaye" src="https://example.com/photo.png" />);
  fireEvent.error(screen.getByRole("img"));
  expect(screen.getByRole("img").textContent).toBe("AT");
  rerender(<UserAvatar name="Abel Tesfaye" src="https://example.com/replacement.png" />);
  expect(screen.getByRole("img").getAttribute("src")).toBe("https://example.com/replacement.png");
  rerender(<UserAvatar name="Abel Tesfaye" src="" />);
  expect(screen.getByRole("img").textContent).toBe("AT");
});
