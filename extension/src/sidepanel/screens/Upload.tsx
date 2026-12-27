import { FileText, Upload as UploadIcon } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { Banner, Screen, ScreenHeading, TextField } from "../components/ui";

const MAX_BYTES = 5 * 1024 * 1024;

/** FR-2 / FR-4: first-run resume upload. Validation here is for speed; the server checks again. */
export function Upload({
  replacing,
  adding = false,
  error: serverError,
  onFile,
}: {
  replacing: boolean;
  /** FR-6: a new version next to the existing ones; asks for its name. */
  adding?: boolean;
  error: string | null;
  onFile: (file: File, label?: string) => void;
}) {
  const [label, setLabel] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function accept(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("That file isn't a PDF. Export your resume as PDF from Word or Google Docs, then try again.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That PDF is over 5 MB. Try exporting it again with smaller images.");
      return;
    }
    onFile(file, adding ? label.trim() || undefined : undefined);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    accept(e.dataTransfer.files[0]);
  }

  const shown = error ?? serverError;

  return (
    <Screen>
      <ScreenHeading title={adding ? "Add a resume version" : replacing ? "Upload your new resume" : "Start with your resume"}>
        {adding
          ? "Upload the version you use for a different kind of job. You'll check it before FitLetter uses it."
          : replacing
            ? "We'll read it and fill in your details, so you don't have to type them. It replaces your current resume and the matches and letters made from it. Your tracker stays."
            : "FitLetter only writes what your resume can back up, so it all starts here."}
      </ScreenHeading>
      <div className="flex flex-col gap-4 px-4 pb-6">
        {shown && <Banner>{shown}</Banner>}
        {adding && (
          <TextField
            label="Name this version"
            hint="For example: Admin, Customer support, Bookkeeping"
            maxLength={40}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        )}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`group flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-150 focus-within:border-ube-600 focus-within:bg-ube-50 ${
            dragging ? "border-ube-600 bg-ube-50" : "border-ube-200 bg-surface hover:border-ube-300 hover:bg-ube-50"
          }`}
        >
          <span className="grid size-12 place-items-center rounded-xl bg-ube-100 text-ube-700 transition-transform duration-200 ease-out group-hover:-translate-y-0.5">
            <UploadIcon aria-hidden className="size-6" />
          </span>
          <span className="mt-4 text-[16px] font-semibold">Choose your resume PDF</span>
          <span className="mt-1 text-[14px] text-muted">or drop it here · PDF up to 5 MB</span>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => {
              accept(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <ul className="flex flex-col gap-2.5 text-[14px] text-muted">
          <Tip>We read your skills, jobs, projects and schooling. You check everything before we use it.</Tip>
          <Tip>We keep what we read from your resume, not the PDF file itself.</Tip>
        </ul>
      </div>
    </Screen>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-ube-500" />
      <span>{children}</span>
    </li>
  );
}
