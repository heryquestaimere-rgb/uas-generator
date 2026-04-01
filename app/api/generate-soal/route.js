export async function POST(req) {
  try {
    const body = await req.json();

    const mapel = String(body?.mapel || "").trim();
    const kelas = String(body?.kelas || "").trim();
    const semester = String(body?.semester || "").trim();
    const materi = String(body?.materi || "").trim();
    const tujuan = String(body?.tujuan || "").trim();
    const tipeSoal = String(body?.tipeSoal || "Pilihan Ganda").trim();
    const jumlahSoal = Math.max(1, Math.min(20, Number(body?.jumlahSoal || 5)));

    if (!mapel || !kelas || !semester || !materi || !tujuan) {
      return Response.json(
        {
          error: "Field mapel, kelas, semester, materi, dan tujuan wajib diisi.",
        },
        { status: 400 }
      );
    }

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          questions: buildFallbackQuestions({
            mapel,
            kelas,
            semester,
            materi,
            tujuan,
            tipeSoal,
            jumlahSoal,
          }),
          source: "fallback",
          note: "OPENAI_API_KEY belum diatur. Menggunakan generator fallback.",
        },
        { status: 200 }
      );
    }

    const prompt = buildPrompt({
      mapel,
      kelas,
      semester,
      materi,
      tujuan,
      tipeSoal,
      jumlahSoal,
    });

    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah asisten guru Indonesia. Buat soal yang jelas, sesuai kurikulum, ramah siswa, dan langsung keluarkan JSON valid.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      return Response.json(
        {
          questions: buildFallbackQuestions({
            mapel,
            kelas,
            semester,
            materi,
            tujuan,
            tipeSoal,
            jumlahSoal,
          }),
          source: "fallback",
          note: `AI request gagal: ${errorText}`,
        },
        { status: 200 }
      );
    }

    const completion = await aiResponse.json();
    const rawContent = completion?.choices?.[0]?.message?.content || "{}";

    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      parsed = { questions: [] };
    }

    const questions = Array.isArray(parsed?.questions)
      ? parsed.questions.map(normalizeQuestion).filter(Boolean)
      : [];

    if (questions.length === 0) {
      return Response.json(
        {
          questions: buildFallbackQuestions({
            mapel,
            kelas,
            semester,
            materi,
            tujuan,
            tipeSoal,
            jumlahSoal,
          }),
          source: "fallback",
          note: "Respons AI kosong atau tidak valid. Menggunakan generator fallback.",
        },
        { status: 200 }
      );
    }

    return Response.json(
      {
        questions: questions.slice(0, jumlahSoal),
        source: "openai",
      },
      { status: 200 }
    );
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Terjadi kesalahan tidak dikenal.",
      },
      { status: 500 }
    );
  }
}

function normalizeQuestion(item) {
  if (!item || typeof item !== "object") return null;

  const question = String(item.question || "").trim();
  const type = String(item.type || "").trim();
  const answer = String(item.answer || "-").trim() || "-";
  const options = Array.isArray(item.options)
    ? item.options.map((opt) => String(opt || "").trim()).filter(Boolean)
    : [];

  if (!question) return null;

  const normalizedType =
    type || (options.length > 0 ? "Pilihan Ganda" : "Isian Singkat");

  return {
    question,
    type: normalizedType,
    options,
    answer,
  };
}

function buildPrompt({ mapel, kelas, semester, materi, tujuan, tipeSoal, jumlahSoal }) {
  return `Buat ${jumlahSoal} soal untuk guru di Indonesia dalam format JSON.

Konteks:
- Mata pelajaran: ${mapel}
- Kelas: ${kelas}
- Semester: ${semester}
- Materi: ${materi}
- Tujuan pembelajaran: ${tujuan}
- Tipe soal: ${tipeSoal}

Aturan:
- Gunakan bahasa Indonesia yang jelas.
- Tingkat kesulitan sesuai jenjang siswa.
- Jika tipe soal = "Pilihan Ganda", semua soal harus pilihan ganda dengan 4 opsi.
- Jika tipe soal = "Isian Singkat", semua soal harus isian singkat tanpa opsi.
- Jika tipe soal = "Campuran", buat campuran pilihan ganda dan isian singkat dalam satu hasil, seimbang sebisa mungkin.
- Untuk pilihan ganda, isi field options dengan 4 opsi dan answer dengan huruf A/B/C/D.
- Untuk isian singkat, isi options dengan [] dan answer dengan jawaban singkat.
- Jangan beri penjelasan di luar JSON.

Format JSON wajib:
{
  "questions": [
    {
      "question": "teks soal",
      "type": "Pilihan Ganda atau Isian Singkat",
      "options": ["opsi A", "opsi B", "opsi C", "opsi D"],
      "answer": "A"
    }
  ]
}`;
}

function buildFallbackQuestions({ materi, tipeSoal, jumlahSoal }) {
  const base = [
    `Konsep utama pada materi ${materi} adalah apa?`,
    `Manakah pernyataan yang paling tepat terkait ${materi}?`,
    `Langkah awal yang tepat untuk menyelesaikan soal ${materi} adalah?`,
    `Contoh penerapan ${materi} dalam kehidupan sehari-hari adalah?`,
    `Tujuan mempelajari ${materi} bagi siswa adalah?`,
    `Kesalahan umum saat mempelajari ${materi} adalah?`,
    `Bagaimana cara memeriksa jawaban pada topik ${materi}?`,
    `Soal berikut menilai kemampuan apa pada materi ${materi}?`,
  ];

  return Array.from({ length: jumlahSoal }, (_, index) => {
    const question = base[index % base.length];
    const isMixed = tipeSoal === "Campuran";
    const isEssay = tipeSoal === "Isian Singkat" || (isMixed && index % 2 === 1);

    if (isEssay) {
      return {
        question,
        type: "Isian Singkat",
        options: [],
        answer: "Sesuai pembahasan guru",
      };
    }

    return {
      question,
      type: "Pilihan Ganda",
      options: [
        `${materi} dipahami sebagai konsep inti pembelajaran`,
        "Materi tidak perlu dianalisis lebih lanjut",
        "Semua jawaban pasti salah",
        "Tidak ada hubungan dengan tujuan pembelajaran",
      ],
      answer: "A",
    };
  });
}

function runDevelopmentChecks() {
  const normalizedMcq = normalizeQuestion({
    question: "Apa itu SPLDV?",
    options: ["A", "B", "C", "D"],
    answer: "A",
  });
  console.assert(normalizedMcq?.type === "Pilihan Ganda", "MCQ should default to Pilihan Ganda");

  const normalizedEssay = normalizeQuestion({
    question: "Jelaskan SPLDV",
    options: [],
    answer: "Jawaban singkat",
  });
  console.assert(normalizedEssay?.type === "Isian Singkat", "Essay should default to Isian Singkat");

  const mixed = buildFallbackQuestions({
    materi: "SPLDV",
    tipeSoal: "Campuran",
    jumlahSoal: 4,
  });
  console.assert(mixed[0].type === "Pilihan Ganda", "Mixed question 1 should be MCQ");
  console.assert(mixed[1].type === "Isian Singkat", "Mixed question 2 should be essay");
  console.assert(mixed.length === 4, "Fallback should match requested length");
}

runDevelopmentChecks();
