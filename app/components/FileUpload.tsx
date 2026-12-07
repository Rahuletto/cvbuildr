"use client";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
// react-pdftotext (pdfjs) is imported lazily in extractText(): its module
// graph touches DOMMatrix at import time, which does not exist during
// Node prerender. Browser-only dynamic import preserves behavior.
import { TbFiles, TbFileSmile } from "react-icons/tb";
import { FaFilePdf, FaXmark } from "react-icons/fa6";
import { ATSResult } from "@/types/Analysis";
import Dialog from "./preview/Dialog";
import { TbLoader2 } from "react-icons/tb";

const FileUpload = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>("");

  const [loading, setLoading] = useState("");
  const [analysis, setAnalysis] = useState<ATSResult | null>(null);
  const [formattedText, setFormattedText] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles && acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
      setFileName(acceptedFiles[0].name);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
    },
  });

  function reset() {
    setSelectedFile(null);
    setFileName("");
    setAnalysis(null);
    setFormattedText(null);
  }

  function extractText() {
    const file = selectedFile;
    if (!file) return;
    setLoading("Extracting..");
    import("react-pdftotext")
      .then((m) => m.default(file))
      .then((text) => {
        fetch("/api/format", {
          method: "POST",
          body: JSON.stringify({
            resume: text,
            format: "detailed"
          }),
        })
          .then((e) => e.json())
          .then((res) => {
            setFormattedText(JSON.stringify(res, null, 2));
            fetch("/api/analyse", {
              method: "POST",
              body: JSON.stringify(res),
              headers: {
                "Content-Type": "application/json"
              }
            })
              .then((r) => r.json() as Promise<ATSResult>)
              .then((analysed) => {
                setAnalysis(analysed);
                setLoading("");
              });
            setLoading("Analysing...");
          });
      })
      .catch(() => console.error("Failed to extract text from pdf"));
  }

  return (
    <>
      <div
        className={`flex flex-col w-screen h-screen items-center justify-center ${
          isDragActive ? "bg-black/40" : "bg-black/0"
        } transition-all duration-200`}
      >
        <div
          {...getRootProps()}
          className={`p-4 relative flex-col gap-12 w-full border-4 h-[40%] lg:w-[60%] mx-3 flex items-center justify-center border-black rounded-2xl transition-all bg-white duration-200 ${
            isDragActive
              ? "shadow-[8px_12px_0px_0px_rgba(0,0,0,1)]"
              : selectedFile
              ? "shadow-[10px_10px_0px_0px_rgba(0,0,0,1)]"
              : "shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
          } ${selectedFile ? "scale-90" : "scale-100"}`}
        >
          {selectedFile && (
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                reset();
              }}
              className="absolute -top-6 rounded-xl -right-6 text-white flex items-center justify-center text-xl font-semibold bg-black h-[50px] w-[50px]"
            >
              <FaXmark />
            </button>
          )}
          <input {...getInputProps()} />
          {isDragActive ? (
            <TbFileSmile className="text-8xl text-black" />
          ) : fileName ? (
            <FaFilePdf className="text-8xl text-black" />
          ) : (
            <TbFiles className="text-8xl text-black" />
          )}
          {isDragActive ? (
            <h3 className="text-center font-semibold text-2xl">
              Drop the files here ...
            </h3>
          ) : fileName ? (
            <h3 className="text-center font-semibold text-xl">
              Selected file: {fileName}
            </h3>
          ) : (
            <h3 className="text-center font-semibold text-2xl max-w-[400px]">
              Drag &apos;n&apos; drop a PDF file here, or click to select one
            </h3>
          )}
        </div>

        <button
          onClick={extractText}
          className="z-10 animate-fadeIn mt-12 flex items-center justify-center opacity-0 text-xl px-4 py-2 rounded-xl font-semibold text-white border-2 border-black bg-black overflow-hidden transition-all duration-300 hover:shadow-hover active:shadow-active"
          disabled={!selectedFile}
        >
          Analyse
        </button>
      </div>

      {analysis && formattedText && (
        <Dialog
          text={formattedText}
          isOpen={!!analysis}
          onClose={() => {
            reset();
          }}
          analysis={analysis}
        />
      )}

      {loading && (
        <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
          className={`exclude-print print:hidden z-50 fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center transition-all duration-300 ease-in-out
      opacity-100`}
        >
          <div
            className={`bg-white flex flex-row items-center justify-center ${
              loading.startsWith("An") ? "w-[600px] py-12 gap-6" : "w-[500px] py-6 gap-4"
            } rounded-xl animate-shapeShift border-[3px] border-black shadow-[4px_6px_0px_0px_rgba(0,0,0,1)] overflow-hidden transition-all duration-300 ease-out
        scale-100 translate-y-0`}
            onClick={(e) => e.stopPropagation()}
          >
            <TbLoader2 className="animate-spin text-4xl" />
            <h1 className="text-3xl font-bold font-mono text-center">
              {loading}
            </h1>
          </div>
        </div>
      )}
    </>
  );
};

export default FileUpload;
