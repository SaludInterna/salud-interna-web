"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export interface GlobalSearchPatientItem {
  id: string;
  given_name: string;
  last_name: string;
  record_number: string;
  dpi: string | null;
  phone_number: string | null;
}

interface GlobalPatientSearchProps {
  onSearch?: (query: string) => Promise<GlobalSearchPatientItem[]>;
}

async function defaultFetchPatients(
  query: string
): Promise<GlobalSearchPatientItem[]> {
  const params = new URLSearchParams({ active: "true", q: query, page: "1" });
  const response = await fetch(`/api/patients?${params.toString()}`);
  if (!response.ok) {
    return [];
  }
  const payload = (await response.json()) as {
    data?: { items?: GlobalSearchPatientItem[] };
  };
  return payload.data?.items ?? [];
}

/**
 * Top-bar global patient search with debounced lookup and keyboard navigation.
 */
export function GlobalPatientSearch({ onSearch }: GlobalPatientSearchProps) {
  const router = useRouter();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchPatientItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const searchFn = onSearch ?? defaultFetchPatients;
        const items = await searchFn(trimmed);
        if (!cancelled) {
          setResults(items.slice(0, 6));
          setActiveIndex(items.length > 0 ? 0 : -1);
          setIsOpen(true);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setActiveIndex(-1);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, onSearch]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function navigateToPatient(patientId: string) {
    setIsOpen(false);
    setQuery("");
    router.push(`/pacientes/${patientId}`);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen || results.length === 0) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      navigateToPatient(results[activeIndex].id);
    } else if (event.key === "Escape") {
      setIsOpen(false);
    }
  }

  const trimmed = query.trim();
  const showDropdown = isOpen && trimmed.length >= 2;

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-label="Buscar paciente por nombre, DPI, expediente o teléfono"
          value={query}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            if (nextQuery.trim().length >= 2) {
              setIsLoading(true);
              setIsOpen(true);
            } else {
              setResults([]);
              setActiveIndex(-1);
              setIsLoading(false);
              setIsOpen(false);
            }
          }}
          onFocus={() => {
            if (trimmed.length >= 2) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder="Buscar paciente por nombre, DPI, expediente o teléfono"
          className="min-h-[44px] w-full rounded-lg border border-border-subtle bg-canvas py-2 pr-9 pl-9 text-sm text-ink placeholder:text-ink-muted focus:border-brand-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
        />
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
              setIsOpen(false);
            }}
            aria-label="Limpiar búsqueda"
            className="absolute right-2 flex h-7 w-7 items-center justify-center rounded text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-lg"
        >
          {isLoading ? (
            <p className="px-4 py-3 text-sm text-ink-muted">Buscando...</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-ink-muted">
              No se encontraron pacientes activos.
            </p>
          ) : (
            <ul>
              {results.map((patient, index) => {
                const isSelected = index === activeIndex;
                return (
                  <li
                    key={patient.id}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => navigateToPatient(patient.id)}
                      className={`flex w-full flex-col items-start px-4 py-2.5 text-left ${
                        isSelected ? "bg-blue-50" : "hover:bg-canvas"
                      }`}
                    >
                      <span className="text-sm font-medium text-ink">
                        {patient.last_name}, {patient.given_name}
                      </span>
                      <span className="text-xs text-ink-muted">
                        {patient.dpi
                          ? `DPI: ${patient.dpi}`
                          : `Sin DPI · ${patient.record_number}`}
                        {patient.phone_number
                          ? ` · ${patient.phone_number}`
                          : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
