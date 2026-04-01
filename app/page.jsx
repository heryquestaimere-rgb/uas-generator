"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, FileText, LogOut, School, User } from "lucide-react";
import saveAs from "file-saver";
import {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  AlignmentType,
  ImageRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  VerticalAlign,
  BorderStyle,
  TextRun,
} from "docx";

const LOGIN_STORAGE_KEY = "uas_generator_user";
const FORM_STORAGE_KEY = "uas_generator_form";

const initialLogin = {
  username: "",
  password: "",
};

const initialForm = {
  nama: "",
  sekolah: "",
  kepsek: "",
  mapel: "",
  kelas: "",
  semester: "",
  waktu: "",
  materi: "",
  tujuan: "",
  jumlahSoal: "5",
  tipeSoal: "Pilihan Ganda",
};

const requiredFields = {
  nama: "Nama guru",
  sekolah: "Nama sekolah",
  kepsek: "Kepala sekolah",
  mapel: "Mata pelajaran",
  kelas: "Kelas",
  semester: "Semester",
  waktu: "Waktu",
  materi: "Materi",
  tujuan: "Tujuan pembelajaran",
};

function cnError(hasError) {
  return hasError
    ? "border-red-500 focus:ring-2 focus:ring-red-300"
    : "border-slate-300 focus:ring-2 focus:ring-slate-300";
}

function buildValidationErrors(form) {
  const errors = {};

  Object.entries(requiredFields).forEach(([key, label]) => {
    if (!String(form[key] ?? "").trim()) {
      errors[key] = `${label} wajib diisi.`;
    }
  });

  if (String(form.waktu ?? "").trim() && Number(form.waktu) <= 0) {
    errors.waktu = "Waktu harus lebih dari 0 menit.";
  }

  if (String(form.jumlahSoal ?? "").trim()) {
    const jumlah = Number(form.jumlahSoal);
    if (!Number.isFinite(jumlah) || jumlah <= 0) {
      errors.jumlahSoal = "Jumlah soal harus lebih dari 0.";
    }
  }

  return errors;
}

function normalizeQuestionItem(item) {
  return {
    question:
      typeof item?.question === "string" && item.question.trim()
        ? item.question.trim()
        : "Soal belum tersedia",
    type:
      item?.type ||
      (Array.isArray(item?.options) && item.options.length > 0
        ? "Pilihan Ganda"
        : "Isian Singkat"),
    options: Array.isArray(item?.options) ? item.options : [],
    answer: item?.answer || "-",
  };
}

function runDevelopmentChecks() {
  const validForm = {
    nama: "Budi",
    sekolah: "SMP Negeri 1",
    kepsek: "Ibu Siti",
    mapel: "Matematika",
    kelas: "VIII A",
    semester: "Ganjil",
    waktu: "90",
    materi: "SPLDV",
    tujuan: "Siswa mampu menyelesaikan SPLDV",
    jumlahSoal: "5",
    tipeSoal: "Pilihan Ganda",
  };

  const cases = [
    {
      name: "all empty fields should return all required errors except optional jumlahSoal",
      input: { ...initialForm, jumlahSoal: "" },
      expectKeys: [
        "nama",
        "sekolah",
        "kepsek",
        "mapel",
        "kelas",
        "semester",
        "waktu",
        "materi",
        "tujuan",
      ],
    },
    {
      name: "valid filled form should return no errors",
      input: validForm,
      expectKeys: [],
    },
    {
      name: "non-positive waktu should return waktu error",
      input: { ...validForm, waktu: "0" },
      expectKeys: ["waktu"],
    },
    {
      name: "non-positive jumlahSoal should return jumlahSoal error",
      input: { ...validForm, jumlahSoal: "0" },
      expectKeys: ["jumlahSoal"],
    },
    {
      name: "normalizeQuestionItem should protect from invalid payload",
      run: () => {
        const normalized = normalizeQuestionItem({ question: "Q1" });
        console.assert(normalized.question === "Q1", "question should be preserved");
        console.assert(Array.isArray(normalized.options), "options should always be array");
        console.assert(normalized.answer === "-", "missing answer should fallback to dash");
        console.assert(normalized.type === "Isian Singkat", "missing options should default to isian singkat");
      },
    },
    {
      name: "normalizeQuestionItem should mark multiple choice when options exist",
      run: () => {
        const normalized = normalizeQuestionItem({ question: "Q2", options: ["A", "B"] });
        console.assert(normalized.type === "Pilihan Ganda", "options should default to pilihan ganda");
      },
    },
  ];

  cases.forEach((testCase) => {
    if (typeof testCase.run === "function") {
      testCase.run();
      return;
    }

    const result = buildValidationErrors(testCase.input);
    const actualKeys = Object.keys(result).sort().join(",");
    const expectedKeys = [...testCase.expectKeys].sort().join(",");
    console.assert(
      actualKeys === expectedKeys,
      `[dev-check] ${testCase.name} failed. Expected: ${expectedKeys}. Actual: ${actualKeys}`
    );
  });
}

function LoginPage({ login, setLogin, onLogin }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <Card className="w-full max-w-md rounded-3xl shadow-lg">
        <CardHeader className="space-y-2">
          <div className="flex items-center gap-2 text-slate-700">
            <School className="h-5 w-5" />
            <span className="text-sm font-medium">Sistem Generator UAS</span>
          </div>
          <CardTitle className="text-2xl">Login Guru</CardTitle>
          <p className="text-sm text-slate-500">
            Masuk untuk mengelola data dokumen dan export Word.
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Username</label>
            <input
              placeholder="Masukkan username"
              className="w-full rounded-2xl border border-slate-300 p-3 outline-none"
              value={login.username}
              onChange={(e) =>
                setLogin((prev) => ({ ...prev, username: e.target.value }))
              }
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Password</label>
            <input
              type="password"
              placeholder="Masukkan password"
              className="w-full rounded-2xl border border-slate-300 p-3 outline-none"
              value={login.password}
              onChange={(e) =>
                setLogin((prev) => ({ ...prev, password: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") onLogin();
              }}
            />
          </div>

          <Button className="w-full rounded-2xl" onClick={onLogin}>
            Login
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function PreviewDocument({ form, logoPreview, generatedQuestions }) {
  return (
    <div className="rounded-3xl border bg-white p-8 shadow-sm">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-4 border-b border-slate-300 pb-4">
          <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border bg-slate-50">
            {logoPreview ? (
              <img
                src={logoPreview}
                alt="Logo sekolah"
                className="h-full w-full object-contain"
              />
            ) : (
              <School className="h-10 w-10 text-slate-400" />
            )}
          </div>

          <div className="flex-1 text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">
              KOP SEKOLAH
            </p>
            <h2 className="text-xl font-bold uppercase text-slate-900">
              {form.sekolah || "NAMA SEKOLAH"}
            </h2>
            <p className="text-sm text-slate-600">
              Kepala Sekolah: {form.kepsek || "................................"}
            </p>
          </div>
        </div>

        <div className="py-6 text-center">
          <h1 className="text-2xl font-bold uppercase tracking-wide text-slate-900">
            Modul Ajar & Soal
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Preview dokumen sebelum export ke Word
          </p>
        </div>

        <div className="space-y-3 text-sm text-slate-800">
          {[
            ["Nama Guru", form.nama || "-"],
            ["Mata Pelajaran", form.mapel || "-"],
            ["Kelas", form.kelas || "-"],
            ["Semester", form.semester || "-"],
            ["Alokasi Waktu", form.waktu ? `${form.waktu} menit` : "-"],
            ["Materi", form.materi || "-"],
            ["Tujuan", form.tujuan || "-"],
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[160px_1fr] gap-2 border-b pb-2">
              <span className="font-semibold">{label}</span>
              <span>: {value}</span>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t pt-4">
          <h3 className="text-lg font-semibold text-slate-900">Preview Soal Otomatis</h3>
          {generatedQuestions.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              Belum ada soal. Klik Generate Soal AI untuk membuat soal otomatis.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              {generatedQuestions.map((rawItem, index) => {
                const item = normalizeQuestionItem(rawItem);
                return (
                  <div key={index} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-slate-900">
                        {index + 1}. {item.question}
                      </p>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                        {item.type}
                      </span>
                    </div>
                    {item.options.length > 0 ? (
                      <div className="mt-2 space-y-1 text-sm text-slate-700">
                        {item.options.map((option, optionIndex) => (
                          <p key={optionIndex}>
                            {String.fromCharCode(65 + optionIndex)}. {option}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-slate-600">Jawaban ditulis langsung oleh siswa.</p>
                    )}
                    <p className="mt-2 text-xs text-slate-500">Kunci: {item.answer}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GeneratorPage({
  user,
  form,
  setForm,
  errors,
  onLogoUpload,
  logoPreview,
  onLogout,
  onExport,
  onReset,
  onGenerateAI,
  generatedQuestions,
  isGenerating,
}) {
  const fields = [
    { key: "nama", label: "Nama Guru", placeholder: "Contoh: Budi Santoso" },
    { key: "sekolah", label: "Nama Sekolah", placeholder: "Contoh: SMP Negeri 1" },
    { key: "kepsek", label: "Kepala Sekolah", placeholder: "Contoh: Dra. Siti Aminah" },
    { key: "mapel", label: "Mata Pelajaran", placeholder: "Contoh: Matematika" },
    { key: "kelas", label: "Kelas", placeholder: "Contoh: VIII A" },
    { key: "semester", label: "Semester", placeholder: "Contoh: Ganjil" },
    { key: "waktu", label: "Waktu (menit)", placeholder: "Contoh: 90", type: "number" },
    { key: "materi", label: "Materi", placeholder: "Contoh: Persamaan Linear Dua Variabel" },
    {
      key: "tujuan",
      label: "Tujuan Pembelajaran",
      placeholder: "Contoh: Siswa mampu menyelesaikan SPLDV dalam konteks sehari-hari",
    },
    { key: "jumlahSoal", label: "Jumlah Soal", placeholder: "Contoh: 5", type: "number" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-slate-500">
              <User className="h-4 w-4" />
              <span className="text-sm">Login sebagai {user.username}</span>
            </div>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">UAS Generator Pro</h1>
            <p className="mt-2 text-sm text-slate-500">
              Form tersimpan otomatis, ada preview dokumen, dan template kop sekolah.
            </p>
          </div>

          <Button variant="outline" className="rounded-2xl" onClick={onLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <Card className="rounded-3xl shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl">
                <FileText className="h-5 w-5" />
                Form Data Dokumen
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                {fields.map((field) => (
                  <div key={field.key} className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">{field.label}</label>
                    {field.key === "tujuan" ? (
                      <textarea
                        name={field.key}
                        placeholder={field.placeholder}
                        value={form[field.key]}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className={`min-h-[110px] w-full rounded-2xl border p-3 outline-none ${cnError(
                          !!errors[field.key]
                        )}`}
                      />
                    ) : (
                      <input
                        name={field.key}
                        type={field.type || "text"}
                        placeholder={field.placeholder}
                        value={form[field.key]}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className={`w-full rounded-2xl border p-3 outline-none ${cnError(
                          !!errors[field.key]
                        )}`}
                      />
                    )}
                    {errors[field.key] && (
                      <p className="text-sm text-red-600">{errors[field.key]}</p>
                    )}
                  </div>
                ))}

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Tipe Soal</label>
                  <select
                    value={form.tipeSoal}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tipeSoal: e.target.value }))
                    }
                    className="w-full rounded-2xl border border-slate-300 p-3 outline-none"
                  >
                    <option>Pilihan Ganda</option>
                    <option>Isian Singkat</option>
                    <option>Campuran</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Logo Sekolah</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={onLogoUpload}
                  className="w-full rounded-2xl border border-slate-300 p-3"
                />
                <p className="text-xs text-slate-500">
                  Upload logo untuk otomatis tampil di kop sekolah dan dokumen Word.
                </p>
              </div>

              {Object.keys(errors).length > 0 && (
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="text-sm">
                    Lengkapi semua field wajib sebelum generate atau export dokumen.
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Button className="rounded-2xl" onClick={onGenerateAI} disabled={isGenerating}>
                  {isGenerating ? "Generating..." : "Generate Soal AI"}
                </Button>
                <Button className="rounded-2xl" onClick={onExport}>
                  Export Word + Logo
                </Button>
                <Button variant="outline" className="rounded-2xl" onClick={onReset}>
                  Reset Form
                </Button>
              </div>

              {generatedQuestions.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-4">
                  <h3 className="font-semibold text-slate-900">Hasil Generate</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Soal otomatis sudah dibuat dan siap dipreview atau diexport ke Word.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Preview Dokumen</h2>
              <p className="text-sm text-slate-500">
                Tampilan ini akan membantu cek isi sebelum file Word dibuat.
              </p>
            </div>
            <PreviewDocument
              form={form}
              logoPreview={logoPreview}
              generatedQuestions={generatedQuestions}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UASGeneratorPro() {
  const [page, setPage] = useState("login");
  const [user, setUser] = useState(null);
  const [login, setLogin] = useState(initialLogin);
  const [form, setForm] = useState(initialForm);
  const [logo, setLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    runDevelopmentChecks();

    const savedUser = localStorage.getItem(LOGIN_STORAGE_KEY);
    const savedForm = localStorage.getItem(FORM_STORAGE_KEY);

    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      setUser(parsedUser);
      setPage("generator");
    }

    if (savedForm) {
      setForm({ ...initialForm, ...JSON.parse(savedForm) });
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(form));
  }, [form]);

  const validationErrors = useMemo(() => buildValidationErrors(form), [form]);

  useEffect(() => {
    setErrors(validationErrors);
  }, [validationErrors]);

  const handleLogin = () => {
    if (!login.username.trim() || !login.password.trim()) {
      alert("Username dan password wajib diisi.");
      return;
    }

    localStorage.setItem(LOGIN_STORAGE_KEY, JSON.stringify(login));
    setUser(login);
    setPage("generator");
  };

  const handleLogout = () => {
    localStorage.removeItem(LOGIN_STORAGE_KEY);
    setUser(null);
    setLogin(initialLogin);
    setPage("login");
  };

  const handleReset = () => {
    setForm(initialForm);
    setLogo(null);
    setLogoPreview(null);
    setGeneratedQuestions([]);
    localStorage.removeItem(FORM_STORAGE_KEY);
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewReader = new FileReader();
    previewReader.onload = () => {
      setLogoPreview(previewReader.result);
    };
    previewReader.readAsDataURL(file);

    const arrayReader = new FileReader();
    arrayReader.onload = () => {
      setLogo(arrayReader.result);
    };
    arrayReader.readAsArrayBuffer(file);
  };

  const fallbackGenerateQuestions = (payload) => {
    const count = Math.max(1, Math.min(20, Number(payload.jumlahSoal || 5)));
    const base = [
      `Konsep utama pada materi ${payload.materi} adalah apa?`,
      `Manakah pernyataan yang paling tepat terkait ${payload.materi}?`,
      `Langkah awal yang tepat untuk menyelesaikan soal ${payload.materi} adalah?`,
      `Contoh penerapan ${payload.materi} dalam kehidupan sehari-hari adalah?`,
      `Tujuan mempelajari ${payload.materi} bagi siswa adalah?`,
      `Kesalahan umum saat mempelajari ${payload.materi} adalah?`,
      `Bagaimana cara memeriksa jawaban pada topik ${payload.materi}?`,
      `Soal berikut menilai kemampuan apa pada materi ${payload.materi}?`,
    ];

    return Array.from({ length: count }, (_, index) => {
      const question = base[index % base.length];
      const isCampuran = payload.tipeSoal === "Campuran";
      const shouldBeEssay = payload.tipeSoal === "Isian Singkat" || (isCampuran && index % 2 === 1);

      if (shouldBeEssay) {
        return normalizeQuestionItem({
          question,
          type: "Isian Singkat",
          options: [],
          answer: "Sesuai pembahasan guru",
        });
      }

      return normalizeQuestionItem({
        question,
        type: "Pilihan Ganda",
        options: [
          `${payload.materi} dipahami sebagai konsep inti pembelajaran`,
          "Materi tidak perlu dianalisis lebih lanjut",
          "Semua jawaban pasti salah",
          "Tidak ada hubungan dengan tujuan pembelajaran",
        ],
        answer: "A",
      });
    });
  };

  const generateQuestionsWithAI = async () => {
    const latestErrors = buildValidationErrors(form);
    setErrors(latestErrors);

    if (Object.keys(latestErrors).length > 0) {
      alert("Lengkapi data wajib sebelum generate soal AI.");
      return;
    }

    setIsGenerating(true);

    const payload = {
      mapel: form.mapel,
      kelas: form.kelas,
      semester: form.semester,
      materi: form.materi,
      tujuan: form.tujuan,
      jumlahSoal: form.jumlahSoal,
      tipeSoal: form.tipeSoal,
    };

    try {
      const response = await fetch("/api/generate-soal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("API generate-soal belum tersedia");
      }

      const data = await response.json();
      const questions = Array.isArray(data.questions)
        ? data.questions.map(normalizeQuestionItem)
        : [];

      if (questions.length === 0) {
        throw new Error("Respons AI tidak berisi soal yang valid");
      }

      setGeneratedQuestions(questions);
    } catch (error) {
      console.warn("Fallback generator aktif:", error);
      setGeneratedQuestions(fallbackGenerateQuestions(payload));
    } finally {
      setIsGenerating(false);
    }
  };

  const buildDocChildren = () => {
    const kopTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 20, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              },
              children: logo
                ? [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        new ImageRun({
                          data: logo,
                          transformation: { width: 80, height: 80 },
                        }),
                      ],
                    }),
                  ]
                : [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [new TextRun("[Logo Sekolah]")],
                    }),
                  ],
            }),
            new TableCell({
              width: { size: 80, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: String(form.sekolah || "NAMA SEKOLAH").toUpperCase(),
                      bold: true,
                      size: 30,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: `Kepala Sekolah: ${form.kepsek || "................................"}`,
                      size: 22,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });

    const questionParagraphs =
      generatedQuestions.length > 0
        ? generatedQuestions.flatMap((rawItem, index) => {
            const item = normalizeQuestionItem(rawItem);
            const optionParagraphs = item.options.map(
              (option, optionIndex) =>
                new Paragraph({
                  text: `${String.fromCharCode(65 + optionIndex)}. ${option}`,
                })
            );

            return [
              new Paragraph({ text: `${index + 1}. ${item.question}` }),
              ...(optionParagraphs.length > 0
                ? optionParagraphs
                : [new Paragraph({ text: "Jawaban ditulis langsung oleh siswa." })]),
              new Paragraph({ text: `Kunci Jawaban: ${item.answer}` }),
              new Paragraph({ text: "" }),
            ];
          })
        : [new Paragraph({ text: "Belum ada soal yang digenerate." })];

    return [
      kopTable,
      new Paragraph({
        border: {
          bottom: {
            color: "000000",
            space: 1,
            style: BorderStyle.SINGLE,
            size: 12,
          },
        },
      }),
      new Paragraph({ text: "" }),
      new Paragraph({
        text: "MODUL AJAR",
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
      }),
      new Paragraph({ text: "" }),
      new Paragraph({ text: `Nama Guru: ${form.nama}` }),
      new Paragraph({ text: `Mata Pelajaran: ${form.mapel}` }),
      new Paragraph({ text: `Kelas: ${form.kelas}` }),
      new Paragraph({ text: `Semester: ${form.semester}` }),
      new Paragraph({ text: `Alokasi Waktu: ${form.waktu} menit` }),
      new Paragraph({ text: `Materi: ${form.materi}` }),
      new Paragraph({ text: `Tujuan Pembelajaran: ${form.tujuan}` }),
      new Paragraph({ text: "" }),
      new Paragraph({
        text: "SOAL OTOMATIS",
        heading: HeadingLevel.HEADING_1,
      }),
      ...questionParagraphs,
    ];
  };

  const exportToWord = async () => {
    const latestErrors = buildValidationErrors(form);
    setErrors(latestErrors);

    if (Object.keys(latestErrors).length > 0) {
      alert("Lengkapi semua field wajib sebelum export.");
      return;
    }

    try {
      const doc = new Document({
        sections: [
          {
            properties: {},
            children: buildDocChildren(),
          },
        ],
      });

      const blob = await Packer.toBlob(doc);
      saveAs(blob, "Modul_Ajar_Final.docx");
    } catch (err) {
      console.error(err);
      alert("Gagal export Word.");
    }
  };

  if (!user || page === "login") {
    return <LoginPage login={login} setLogin={setLogin} onLogin={handleLogin} />;
  }

  return (
    <GeneratorPage
      user={user}
      form={form}
      setForm={setForm}
      errors={errors}
      onLogoUpload={handleLogoUpload}
      logoPreview={logoPreview}
      onLogout={handleLogout}
      onExport={exportToWord}
      onReset={handleReset}
      onGenerateAI={generateQuestionsWithAI}
      generatedQuestions={generatedQuestions}
      isGenerating={isGenerating}
    />
  );
}
