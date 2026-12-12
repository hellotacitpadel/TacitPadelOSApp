"use client";

import { motion, useReducedMotion, type HTMLMotionProps, type MotionStyle } from "framer-motion";

export type AsyncStatus = "idle" | "loading" | "success" | "error";

interface AsyncButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  status?: AsyncStatus;
  children: React.ReactNode;
}

function Spinner() {
  return (
    <svg
      className="animate-spin"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
    >
      <path d="M21 12a9 9 0 11-6.2-8.56" />
    </svg>
  );
}

function Check() {
  return (
    <motion.svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 22 }}
    >
      <path d="M5 12l4 4L19 6" />
    </motion.svg>
  );
}

export default function AsyncButton({
  status = "idle",
  children,
  className = "",
  disabled,
  style,
  ...props
}: AsyncButtonProps) {
  const reduce = useReducedMotion();

  const shake = status === "error";
  const animate = shake
    ? reduce
      ? { opacity: [1, 0.4, 1] }
      : { x: [0, -8, 8, -6, 6, -2, 2, 0] }
    : { x: 0, opacity: 1 };

  return (
    <motion.button
      animate={animate}
      style={style as MotionStyle}
      transition={{ duration: shake ? 0.45 : 0.15 }}
      disabled={disabled || status === "loading" || status === "success"}
      className={`flex items-center justify-center gap-2 ${className}`}
      {...props}
    >
      {status === "loading" ? (
        <Spinner />
      ) : status === "success" ? (
        <Check />
      ) : (
        children
      )}
    </motion.button>
  );
}
