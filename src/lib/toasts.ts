export type ToastTone = "success" | "error" | "info";

export type ToastInput = {
  tone: ToastTone;
  title: string;
  detail?: string;
  links?: { label: string; href: string }[];
};

export type Toast = ToastInput & { id: number };

export const TOAST_LIMIT = 3;

// errors stay long enough to be read, confirmations clear themselves
export function toastLifetime(tone: ToastTone): number {
  return tone === "error" ? 14_000 : tone === "success" ? 12_000 : 5_000;
}

export function pushToast(list: Toast[], toast: Toast): Toast[] {
  return [...list, toast].slice(-TOAST_LIMIT);
}

export function dropToast(list: Toast[], id: number): Toast[] {
  return list.filter((toast) => toast.id !== id);
}
