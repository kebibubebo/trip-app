import type { ComponentProps } from "react";
import { Dialog } from "./dialog";

export function Sheet({ className = "", ...props }: ComponentProps<"dialog">) {
  return <Dialog className={`sheet ${className}`} {...props} />;
}
