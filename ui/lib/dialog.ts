import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Footer layout for a form inside FormDialog: note on the left, primary action on the right.
// Kept out of the "use client" module so server components receive real strings.
export const dialogFooter = "-mx-6 mt-6 flex flex-col-reverse gap-3 border-t px-6 pt-4 sm:flex-row sm:items-center";
export const dialogSubmit = cn(buttonVariants({ variant: "default" }), "h-10 px-5 sm:order-last");
