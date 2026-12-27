export type ConfirmRequest = {
  title: string;
  description?: string;
  /** The button that goes ahead, named after what it does ("Delete team"). */
  action: string;
  tone?: 'danger' | 'default';
};
type Pending = ConfirmRequest & { resolve: (confirmed: boolean) => void };

let show: ((pending: Pending) => void) | null = null;

/** Called once by ConfirmHost, which is mounted in the root layout. */
export function onConfirmRequest(listener: (pending: Pending) => void) {
  show = listener;
  return () => { if (show === listener) show = null; };
}

/** Asks a yes/no question in a shadcn alert dialog: `if (!(await confirmAction({ … }))) return;` */
export function confirmAction(request: ConfirmRequest) {
  return new Promise<boolean>((resolve) => {
    if (show) show({ ...request, resolve });
    else resolve(false);
  });
}
