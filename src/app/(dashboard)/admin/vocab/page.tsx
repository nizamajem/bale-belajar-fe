"use client";

import { motion } from "framer-motion";
import {
  Languages,
  Loader2,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { DashboardShell } from "../../_components/dashboard-shell";
import { VOCAB_LEVEL_LABEL, VocabCategory, VocabLevel, VocabWord } from "@/lib/types";

const LEVELS: VocabLevel[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

const emptyCategoryForm = { key: "", name: "" };

type WordForm = {
  categoryId: string;
  english: string;
  korean: string;
  koreanRomanized: string;
  exampleSentenceEn: string;
  exampleSentenceKo: string;
  level: VocabLevel;
};

const emptyWordForm: WordForm = {
  categoryId: "",
  english: "",
  korean: "",
  koreanRomanized: "",
  exampleSentenceEn: "",
  exampleSentenceKo: "",
  level: "BEGINNER",
};

export default function AdminVocabPage() {
  const [categories, setCategories] = useState<VocabCategory[]>([]);
  const [words, setWords] = useState<VocabWord[]>([]);
  const [loadingWords, setLoadingWords] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);
  const [categorySubmitting, setCategorySubmitting] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const [showWordModal, setShowWordModal] = useState(false);
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [wordForm, setWordForm] = useState<WordForm>(emptyWordForm);
  const [wordSubmitting, setWordSubmitting] = useState(false);
  const [wordError, setWordError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const { data } = await apiFetch<VocabCategory[]>("/admin/vocab/categories");
      setCategories(data);
    } catch {
      setCategories([]);
    }
  }, []);

  const loadWords = useCallback(async () => {
    setLoadingWords(true);
    try {
      const { data } = await apiFetch<VocabWord[]>("/admin/vocab/words", {
        query: {
          categoryId: categoryFilter || undefined,
          level: levelFilter || undefined,
          search: search || undefined,
        },
      });
      setWords(data);
    } catch {
      setWords([]);
    } finally {
      setLoadingWords(false);
    }
  }, [categoryFilter, levelFilter, search]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const timeout = setTimeout(() => void loadWords(), 300);
    return () => clearTimeout(timeout);
  }, [loadWords]);

  // --- Kategori ---

  function openCategoryModal() {
    setCategoryForm(emptyCategoryForm);
    setCategoryError(null);
    setShowCategoryModal(true);
  }

  async function handleCreateCategory(event: FormEvent) {
    event.preventDefault();
    setCategoryError(null);
    setCategorySubmitting(true);
    try {
      await apiFetch<VocabCategory>("/admin/vocab/categories", {
        method: "POST",
        body: { key: categoryForm.key.trim(), name: categoryForm.name.trim() },
      });
      setShowCategoryModal(false);
      await loadCategories();
    } catch (err) {
      setCategoryError(
        err instanceof ApiError ? err.message : "Gagal menyimpan kategori.",
      );
    } finally {
      setCategorySubmitting(false);
    }
  }

  async function toggleCategoryActive(category: VocabCategory) {
    await apiFetch(`/admin/vocab/categories/${category.id}`, {
      method: "PATCH",
      body: { isActive: !category.isActive },
    });
    await loadCategories();
  }

  // --- Kosakata ---

  function openCreateWordModal() {
    setEditingWordId(null);
    setWordForm({
      ...emptyWordForm,
      categoryId: categoryFilter || categories[0]?.id || "",
    });
    setWordError(null);
    setShowWordModal(true);
  }

  function openEditWordModal(word: VocabWord) {
    setEditingWordId(word.id);
    setWordForm({
      categoryId: word.categoryId,
      english: word.english,
      korean: word.korean,
      koreanRomanized: word.koreanRomanized ?? "",
      exampleSentenceEn: word.exampleSentenceEn ?? "",
      exampleSentenceKo: word.exampleSentenceKo ?? "",
      level: word.level,
    });
    setWordError(null);
    setShowWordModal(true);
  }

  function updateWordField<K extends keyof WordForm>(field: K, value: WordForm[K]) {
    setWordForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmitWord(event: FormEvent) {
    event.preventDefault();
    if (!wordForm.categoryId) {
      setWordError("Pilih kategori dulu.");
      return;
    }
    setWordError(null);
    setWordSubmitting(true);
    const body = {
      categoryId: wordForm.categoryId,
      english: wordForm.english.trim(),
      korean: wordForm.korean.trim(),
      koreanRomanized: wordForm.koreanRomanized.trim() || undefined,
      exampleSentenceEn: wordForm.exampleSentenceEn.trim() || undefined,
      exampleSentenceKo: wordForm.exampleSentenceKo.trim() || undefined,
      level: wordForm.level,
    };
    try {
      if (editingWordId) {
        await apiFetch<VocabWord>(`/admin/vocab/words/${editingWordId}`, {
          method: "PATCH",
          body,
        });
      } else {
        await apiFetch<VocabWord>("/admin/vocab/words", { method: "POST", body });
      }
      setShowWordModal(false);
      await loadWords();
    } catch (err) {
      setWordError(err instanceof ApiError ? err.message : "Gagal menyimpan kosakata.");
    } finally {
      setWordSubmitting(false);
    }
  }

  async function handleDeleteWord(word: VocabWord) {
    const ok = window.confirm(`Nonaktifkan kosakata "${word.english}"?`);
    if (!ok) return;
    await apiFetch(`/admin/vocab/words/${word.id}`, { method: "DELETE" });
    await loadWords();
  }

  return (
    <DashboardShell title="Kosakata Korea">
      <section className="rounded-[8px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-black uppercase text-[#0E3A5F]">
              Bank kosakata
            </p>
            <h2 className="font-heading text-2xl font-black">Kategori</h2>
          </div>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-white px-4 py-3 font-heading font-black text-[#0E3A5F] shadow-[0_5px_0_#e2e8f0] ring-2 ring-slate-200 active:translate-y-1 active:shadow-none"
            onClick={openCategoryModal}
            type="button"
          >
            <Plus size={18} />
            Tambah kategori
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {categories.length === 0 ? (
            <p className="font-bold text-slate-500">Belum ada kategori.</p>
          ) : (
            categories.map((category) => (
              <button
                className={[
                  "flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-black transition",
                  category.isActive
                    ? "border-[#F4B400] bg-[#FFF3E0] text-[#0E3A5F]"
                    : "border-slate-200 bg-slate-50 text-slate-400 line-through",
                ].join(" ")}
                key={category.id}
                onClick={() => toggleCategoryActive(category)}
                title={category.isActive ? "Klik untuk nonaktifkan" : "Klik untuk aktifkan"}
                type="button"
              >
                <Tags size={14} />
                {category.name}
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs">
                  {category._count?.words ?? 0}
                </span>
              </button>
            ))
          )}
        </div>
      </section>

      <section className="mt-5 rounded-[8px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-black uppercase text-[#0E3A5F]">
              Bank kosakata
            </p>
            <h2 className="font-heading text-2xl font-black">Kosakata Inggris-Korea</h2>
          </div>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#F4B400] px-4 py-3 font-heading font-black text-[#0E3A5F] shadow-[0_5px_0_#C28F00] active:translate-y-1 active:shadow-none disabled:opacity-60"
            disabled={categories.length === 0}
            onClick={openCreateWordModal}
            type="button"
          >
            <Plus size={18} />
            Tambah kosakata
          </button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_180px_180px]">
          <label className="flex items-center gap-3 rounded-[8px] border-2 border-slate-200 px-4 py-3">
            <Search className="text-slate-400" size={20} />
            <input
              className="w-full bg-transparent font-bold outline-none"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kata Inggris atau Korea"
              value={search}
            />
          </label>
          <select
            className="rounded-[8px] border-2 border-slate-200 px-4 py-3 font-bold outline-none"
            onChange={(event) => setCategoryFilter(event.target.value)}
            value={categoryFilter}
          >
            <option value="">Semua kategori</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            className="rounded-[8px] border-2 border-slate-200 px-4 py-3 font-bold outline-none"
            onChange={(event) => setLevelFilter(event.target.value)}
            value={levelFilter}
          >
            <option value="">Semua level</option>
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {VOCAB_LEVEL_LABEL[level]}
              </option>
            ))}
          </select>
        </div>

        <div className="hide-scrollbar mt-5 overflow-x-auto">
          {loadingWords ? (
            <div className="grid place-items-center py-10">
              <Loader2 className="animate-spin text-slate-400" size={28} />
            </div>
          ) : words.length === 0 ? (
            <p className="py-10 text-center font-bold text-slate-500">
              Belum ada kosakata yang cocok.
            </p>
          ) : (
            <table className="w-full min-w-[820px] border-separate border-spacing-y-2">
              <thead>
                <tr className="text-left text-xs font-black uppercase text-slate-400">
                  <th className="px-4 py-2">Inggris</th>
                  <th className="px-4 py-2">Korea</th>
                  <th className="px-4 py-2">Kategori</th>
                  <th className="px-4 py-2">Level</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {words.map((word, index) => (
                  <motion.tr
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-[#f8fafc]"
                    initial={{ opacity: 0, y: 8 }}
                    key={word.id}
                    transition={{ delay: index * 0.03 }}
                  >
                    <td className="rounded-l-[8px] px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-[8px] bg-white text-[#0E3A5F]">
                          <Languages size={17} />
                        </span>
                        <span className="font-heading font-black">{word.english}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-bold text-slate-600">
                      {word.korean}
                      {word.koreanRomanized ? (
                        <span className="ml-1 text-slate-400">
                          ({word.koreanRomanized})
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-4 font-bold text-slate-600">
                      {word.category.name}
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-[#eef2f7] px-3 py-1 text-xs font-black text-[#0E3A5F]">
                        {VOCAB_LEVEL_LABEL[word.level]}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={[
                          "rounded-full px-3 py-1 text-xs font-black",
                          word.isActive
                            ? "bg-[#f0fdf4] text-[#16a34a]"
                            : "bg-[#fff1f2] text-[#e11d48]",
                        ].join(" ")}
                      >
                        {word.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="rounded-r-[8px] px-4 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          className="grid size-9 place-items-center rounded-[8px] border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          onClick={() => openEditWordModal(word)}
                          title="Edit"
                          type="button"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="grid size-9 place-items-center rounded-[8px] border border-slate-200 bg-white text-[#e11d48] hover:bg-[#fff1f2]"
                          onClick={() => handleDeleteWord(word)}
                          title="Nonaktifkan"
                          type="button"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {showCategoryModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/40 px-4 py-6">
          <motion.div
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm rounded-[8px] bg-white p-5 shadow-xl sm:p-6"
            initial={{ opacity: 0, scale: 0.96 }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-heading text-xl font-black">Tambah kategori</h3>
              <button onClick={() => setShowCategoryModal(false)} type="button">
                <X size={20} />
              </button>
            </div>
            <form className="grid gap-3" onSubmit={handleCreateCategory}>
              <input
                className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                onChange={(event) =>
                  setCategoryForm((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="Nama kategori (misal: Makanan)"
                required
                value={categoryForm.name}
              />
              <input
                className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                onChange={(event) =>
                  setCategoryForm((prev) => ({ ...prev, key: event.target.value }))
                }
                placeholder="Key unik (misal: food)"
                required
                value={categoryForm.key}
              />

              {categoryError ? (
                <p className="rounded-[8px] bg-[#fff1f2] px-4 py-3 text-sm font-bold text-[#e11d48]">
                  {categoryError}
                </p>
              ) : null}

              <button
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#F4B400] px-4 py-3 font-heading font-black text-[#0E3A5F] shadow-[0_5px_0_#C28F00] disabled:opacity-70"
                disabled={categorySubmitting}
                type="submit"
              >
                {categorySubmitting ? <Loader2 className="animate-spin" size={18} /> : null}
                Simpan kategori
              </button>
            </form>
          </motion.div>
        </div>
      ) : null}

      {showWordModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/40 px-4 py-6">
          <motion.div
            animate={{ opacity: 1, scale: 1 }}
            className="max-h-[calc(100vh-48px)] w-full max-w-lg overflow-y-auto rounded-[8px] bg-white p-5 shadow-xl sm:p-6"
            initial={{ opacity: 0, scale: 0.96 }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-heading text-xl font-black">
                {editingWordId ? "Edit kosakata" : "Tambah kosakata"}
              </h3>
              <button onClick={() => setShowWordModal(false)} type="button">
                <X size={20} />
              </button>
            </div>
            <form className="grid gap-3" onSubmit={handleSubmitWord}>
              <select
                className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                onChange={(event) => updateWordField("categoryId", event.target.value)}
                required
                value={wordForm.categoryId}
              >
                <option disabled value="">
                  Pilih kategori
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                  onChange={(event) => updateWordField("english", event.target.value)}
                  placeholder="Kata Inggris (mis. hello)"
                  required
                  value={wordForm.english}
                />
                <input
                  className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                  onChange={(event) => updateWordField("korean", event.target.value)}
                  placeholder="Kata Korea (mis. 안녕하세요)"
                  required
                  value={wordForm.korean}
                />
              </div>
              <input
                className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                onChange={(event) =>
                  updateWordField("koreanRomanized", event.target.value)
                }
                placeholder="Romanisasi (opsional, mis. annyeonghaseyo)"
                value={wordForm.koreanRomanized}
              />
              <select
                className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                onChange={(event) =>
                  updateWordField("level", event.target.value as VocabLevel)
                }
                value={wordForm.level}
              >
                {LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {VOCAB_LEVEL_LABEL[level]}
                  </option>
                ))}
              </select>
              <textarea
                className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                onChange={(event) =>
                  updateWordField("exampleSentenceEn", event.target.value)
                }
                placeholder="Contoh kalimat Inggris (opsional)"
                rows={2}
                value={wordForm.exampleSentenceEn}
              />
              <textarea
                className="rounded-[8px] border-2 border-slate-200 px-4 py-2 font-bold outline-none"
                onChange={(event) =>
                  updateWordField("exampleSentenceKo", event.target.value)
                }
                placeholder="Contoh kalimat Korea (opsional)"
                rows={2}
                value={wordForm.exampleSentenceKo}
              />

              {wordError ? (
                <p className="rounded-[8px] bg-[#fff1f2] px-4 py-3 text-sm font-bold text-[#e11d48]">
                  {wordError}
                </p>
              ) : null}

              <button
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#F4B400] px-4 py-3 font-heading font-black text-[#0E3A5F] shadow-[0_5px_0_#C28F00] disabled:opacity-70"
                disabled={wordSubmitting}
                type="submit"
              >
                {wordSubmitting ? <Loader2 className="animate-spin" size={18} /> : null}
                {editingWordId ? "Simpan perubahan" : "Simpan kosakata"}
              </button>
            </form>
          </motion.div>
        </div>
      ) : null}
    </DashboardShell>
  );
}
