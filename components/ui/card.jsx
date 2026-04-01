import { cn } from "@/lib/utils";

export function Card({ className = "", ...props }) {
  return <div className={cn("rounded-2xl border bg-white", className)} {...props} />;
}

export function CardHeader({ className = "", ...props }) {
  return <div className={cn("p-6 pb-0", className)} {...props} />;
}

export function CardTitle({ className = "", ...props }) {
  return <h3 className={cn("text-lg font-semibold", className)} {...props} />;
}

export function CardContent({ className = "", ...props }) {
  return <div className={cn("p-6", className)} {...props} />;
}
