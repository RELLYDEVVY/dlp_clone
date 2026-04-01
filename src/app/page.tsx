"use client";

import { useState, useRef, ChangeEvent, DragEvent } from "react";
import { supabase } from "@/lib/supabase";
import { scanForSensitiveData, isSupportedFile, DLPFinding } from "@/lib/dlp-engine";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, ShieldAlert, UploadCloud, FileText, CheckCircle2, Loader2, AlertTriangle, X } from "lucide-react";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [findings, setFindings] = useState<DLPFinding[]>([]);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const resetState = () => {
    setFile(null);
    setFindings([]);
    setUploadStatus("idle");
    setErrorMsg("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFile = async (selectedFile: File) => {
    resetState();

    if (!isSupportedFile(selectedFile.name)) {
      setErrorMsg("Unsupported file type. Please upload .txt, .md, .csv, or .json");
      return;
    }

    setFile(selectedFile);
    setIsScanning(true);

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const content = e.target?.result as string;

        // Simulating scan delay for UX so it doesn't just flicker
        await new Promise((r) => setTimeout(r, 800));

        const results = scanForSensitiveData(content);
        setFindings(results);
        setIsScanning(false);
      };
      reader.onerror = () => {
        setErrorMsg("Failed to read file.");
        setIsScanning(false);
      };
      reader.readAsText(selectedFile);
    } catch (err) {
      setErrorMsg("An unexpected error occurred during scan.");
      setIsScanning(false);
    }
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const uploadToSupabase = async () => {
    if (!file) return;

    setIsUploading(true);
    setUploadStatus("idle");
    setErrorMsg("");

    try {
      // Upload the file
      const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;

      const { error } = await supabase.storage
        .from("dlp-files")
        .upload(`uploads/${fileName}`, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (error) {
        if (error.message?.includes("Failed to fetch") || error.message?.includes("fetch")) {
          throw new Error(
            "Cannot reach Supabase. Your project may be paused. Go to supabase.com/dashboard and restore it."
          );
        }
        if (error.message?.includes("not found") || error.message?.includes("Bucket not found")) {
          throw new Error(
            'Storage bucket "dlp-files" does not exist. Create it in Supabase Dashboard → Storage → New Bucket → name it "dlp-files".'
          );
        }
        throw error;
      }

      setUploadStatus("success");
    } catch (err: any) {
      console.error("Upload error:", err);
      setErrorMsg(err.message || "Failed to upload to Supabase.");
      setUploadStatus("error");
    } finally {
      setIsUploading(false);
    }
  };

  const hasSensitives = findings.length > 0;

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-indigo-500/30">
      {/* Dynamic Background */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px] mix-blend-screen" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-rose-600/20 rounded-full blur-[120px] mix-blend-screen" />
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen p-4 sm:p-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center justify-center p-3 mb-4 rounded-xl bg-white/5 border border-white/10 shadow-xl backdrop-blur-md">
            <Shield className="w-8 h-8 text-indigo-400" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-3 bg-gradient-to-br from-white to-white/60 bg-clip-text text-transparent">
            DLP Content Scanner
          </h1>
          <p className="text-zinc-400 max-w-md mx-auto">
            Upload text-based files safely. Our engine instantly prevents sensitive data leaks via edge scanning.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full max-w-xl"
        >
          {/* Main Card */}
          <div className="bg-zinc-900/50 backdrop-blur-xl border border-white/10 rounded-3xl overflow-hidden shadow-2xl p-6 sm:p-8 relative">

            {/* Dropzone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`
                relative flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-10 transition-all cursor-pointer group
                ${isDragging ? 'border-indigo-500 bg-indigo-500/10' : 'border-zinc-700 hover:border-indigo-400/50 hover:bg-white/5'}
                ${file ? 'border-zinc-800 bg-white/[0.02]' : ''}
              `}
            >
              <input
                type="file"
                className="hidden"
                ref={fileInputRef}
                onChange={onFileChange}
                accept=".txt,.md,.json,.csv"
              />

              <AnimatePresence mode="wait">
                {!file ? (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center"
                  >
                    <div className="w-16 h-16 mb-4 rounded-full bg-indigo-500/10 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <UploadCloud className="w-8 h-8 text-indigo-400" />
                    </div>
                    <p className="text-lg font-medium text-zinc-200 mb-1">Click to upload or drag & drop</p>
                    <p className="text-sm text-zinc-500">Supports .txt, .csv, .md, .json</p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="file"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center w-full"
                  >
                    <div className="flex items-center gap-4 w-full p-4 rounded-xl bg-black/40 border border-white/5 mb-2">
                      <FileText className="w-8 h-8 text-indigo-400 shrink-0" />
                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-sm font-medium text-zinc-200 truncate">{file.name}</p>
                        <p className="text-xs text-zinc-500">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); resetState(); }}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors text-zinc-400 hover:text-white"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Error Message */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <p>{errorMsg}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Scanning State */}
            <AnimatePresence>
              {isScanning && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginTop: 24 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="flex flex-col items-center justify-center p-6 overflow-hidden"
                >
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-4" />
                  <p className="text-sm font-medium text-zinc-300">Scanning content in memory...</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Scan Results */}
            <AnimatePresence>
              {file && !isScanning && findings.length >= 0 && uploadStatus === 'idle' && !errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mt-6"
                >
                  {hasSensitives ? (
                    <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                      <div className="flex items-center gap-3 mb-4 text-amber-500">
                        <ShieldAlert className="w-6 h-6" />
                        <h3 className="font-semibold text-lg">Sensitive Data Found!</h3>
                      </div>
                      <div className="space-y-2 mb-6">
                        {findings.map((finding) => (
                          <div key={finding.type} className="flex justify-between items-center p-3 rounded-xl bg-black/40 border border-white/5">
                            <span className="font-medium capitalize text-amber-200">{finding.type}</span>
                            <span className="text-xs font-bold px-2 py-1 rounded-md bg-amber-500/20 text-amber-500">
                              {finding.count} {finding.count === 1 ? 'match' : 'matches'}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-sm text-amber-400/80 mb-4 px-1">
                        Uploading this file violates data policies. Are you sure you wish to proceed? You should redact this data.
                      </p>
                      <button
                        onClick={uploadToSupabase}
                        disabled={isUploading}
                        className={`w-full flex items-center justify-center py-3 px-4 rounded-xl border border-rose-500/20 font-medium transition-all relative overflow-hidden disabled:opacity-100 disabled:cursor-not-allowed ${isUploading ? 'bg-rose-500 text-white bg-stripes' : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                          }`}
                      >
                        {isUploading ? 'Loading...' : 'Acknowledge & Force Upload'}
                      </button>
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                      <div className="flex items-center gap-3 mb-4 text-emerald-500">
                        <CheckCircle2 className="w-6 h-6" />
                        <h3 className="font-semibold text-lg">Clean Content</h3>
                      </div>
                      <p className="text-sm text-emerald-400/80 mb-6 font-medium">
                        No sensitive patterns were detected in the file. Safe to proceed.
                      </p>
                      <button
                        onClick={uploadToSupabase}
                        disabled={isUploading}
                        className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-white font-medium transition-all shadow-lg shadow-indigo-500/20 relative overflow-hidden disabled:opacity-100 disabled:cursor-not-allowed ${isUploading ? 'bg-indigo-500 bg-stripes text-xl font-bold tracking-wide' : 'bg-indigo-500 hover:bg-indigo-600'
                          }`}
                      >
                        {!isUploading && <UploadCloud className="w-5 h-5" />}
                        {isUploading ? 'Loading...' : 'Upload File securely'}
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Upload Success */}
            <AnimatePresence>
              {uploadStatus === 'success' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-6 flex flex-col items-center justify-center p-8 rounded-2xl border border-white/10 bg-white/5"
                >
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">Upload Complete</h3>
                  <p className="text-zinc-400 text-sm text-center mb-6">
                    Your file has been safely processed and stored in Supabase.
                  </p>
                  <button
                    onClick={resetState}
                    className="py-2 px-6 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-sm font-medium"
                  >
                    Scan Another File
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        </motion.div>

        <p className="mt-8 text-sm text-zinc-500 font-medium">
          DLP protection running locally • Powered by Supabase
        </p>
      </div>
    </div>
  );
}
