import { use, type ComponentProps } from "react";
import { cn } from "../ui/cn";
import { FieldContext, inputClass, type InputSize } from "./control";

interface TextInputProps extends Omit<ComponentProps<"input">, "size"> {
  size?: InputSize;
}

/** Single-line text input drawn as the design's box. Inside a `<Field>` it takes the field's label, message and error state. */
export function TextInput({ size = "md", type = "text", className, ...rest }: TextInputProps) {
  const field = use(FieldContext);
  const invalid = Boolean(rest["aria-invalid"] ?? field.invalid);
  return <input id={field.id} type={type} aria-describedby={field.describedBy} className={cn("w-full", inputClass(size, invalid), className)} {...rest} aria-invalid={invalid || undefined} />;
}
