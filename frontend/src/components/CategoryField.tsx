import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { request } from "../lib/api";
import { TextInput } from "./ui";

/** Free text with suggestions: picking one or typing a new category both work. */
export function CategoryField({
  value,
  onChange,
  label = "Category (optional)",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  const listId = useId();
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => request<string[]>("/categories") });
  return (
    <>
      <TextInput
        label={label}
        hint="Pick one or type a new one, such as your program."
        list={listId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={60}
      />
      <datalist id={listId}>
        {categories.data?.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </>
  );
}
