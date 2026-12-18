import StudioLogo from "./StudioLogo";
import { ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
export default function Dialog({
  children,
  close,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <section className="p-6 sm:p-7">
        <div className="mb-3 flex items-center justify-between gap-2">
          <StudioLogo />
          <button className="icon" aria-label="Đóng / Close" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <h2 className="display mb-4 text-[27px]">{title}</h2>
        {children}
      </section>
    </dialog>
  );
}
