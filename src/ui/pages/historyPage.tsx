import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { apiClient } from "../../utils/apiClient";

type OperationalStatus = "simulation" | "active" | "closed";
type StatusFilter = "all" | OperationalStatus;

interface HistoryResult {
  billing_date?: string | null;
}

interface HistoryItem {
  id: number;
  sequencing_start?: string | null;
  created_at?: string | null;
  operational_status?: OperationalStatus | null;
  results?: HistoryResult[] | null;
}

interface HistoryRow extends HistoryItem {
  lastDelivery: string | null;
  operational_status: OperationalStatus;
}

const STATUS_LABEL: Record<OperationalStatus, string> = {
  simulation: "Simulação",
  active: "Em Vigor",
  closed: "Encerrado",
};

const STATUS_CLASS: Record<OperationalStatus, string> = {
  simulation: "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]",
  active: "bg-[#ecfdf3] text-[#15803d] border-[#abefc6]",
  closed: "bg-[#f2f4f7] text-[#667085] border-[#d0d5dd]",
};

function normalizeStatus(value: string | null | undefined): OperationalStatus {
  if (value === "active" || value === "closed" || value === "simulation") {
    return value;
  }
  return "simulation";
}

function parseWallClock(value: string): Date | null {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseCreatedAt(value: string): Date | null {
  const normalized = value.trim().replace(/(\.\d{3})\d+/, "$1");
  const hasZone = /(?:z|[+-]\d{2}:\d{2})$/i.test(normalized);
  const parsed = new Date(hasZone ? normalized : `${normalized}Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateTime(date: Date | null): { date: string; time: string } | null {
  if (!date) return null;
  return {
    date: date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }),
    time: date.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function billingDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

function formatBillingDay(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}/${month}/${year}`;
}

function maxBillingDay(results: HistoryResult[] | null | undefined): string | null {
  let maxDay: string | null = null;
  for (const result of results ?? []) {
    const day = billingDay(result.billing_date);
    if (day && (!maxDay || day > maxDay)) maxDay = day;
  }
  return maxDay;
}

function DateCell({
  date,
  time,
}: {
  date: string | null;
  time?: string | null;
}) {
  if (!date) {
    return <span className="text-[#667085]">—</span>;
  }

  return (
    <span>
      <span className="block font-semibold text-[#111827]">{date}</span>
      {time ? (
        <span className="mt-0.5 block text-xs text-[#667085]">{time}</span>
      ) : null}
    </span>
  );
}

function StatusSelect({
  value,
  disabled,
  onChange,
}: {
  value: OperationalStatus;
  disabled: boolean;
  onChange: (next: OperationalStatus) => void;
}) {
  return (
    <div className="relative inline-flex items-center">
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as OperationalStatus)}
        className={`appearance-none rounded-full border py-1 pl-2 pr-7 text-xs font-bold outline-none focus:border-[#1764ff] disabled:cursor-wait disabled:opacity-70 ${STATUS_CLASS[value]}`}
        aria-label="Status do sequenciamento"
      >
        <option value="simulation">{STATUS_LABEL.simulation}</option>
        <option value="active">{STATUS_LABEL.active}</option>
        <option value="closed">{STATUS_LABEL.closed}</option>
      </select>
      {disabled ? (
        <span className="pointer-events-none absolute right-2 h-3 w-3 animate-spin rounded-full border-b-2 border-current" />
      ) : (
        <span className="pointer-events-none absolute right-2 text-[10px] opacity-70">▾</span>
      )}
    </div>
  );
}

function HistoryPage() {
  const navigate = useNavigate();
  const [historyData, setHistoryData] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [updatingIds, setUpdatingIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    async function getHistory() {
      try {
        setIsLoading(true);
        const { data } = await apiClient.get<HistoryItem[]>("/production-schedule");
        setHistoryData(Array.isArray(data) ? data : []);
      } catch (error) {
        console.log(error);
        setHistoryData([]);
      } finally {
        setIsLoading(false);
      }
    }
    getHistory();
  }, []);

  const rows = useMemo<HistoryRow[]>(() => {
    return historyData
      .map((item) => ({
        ...item,
        lastDelivery: maxBillingDay(item.results),
        operational_status: normalizeStatus(item.operational_status),
      }))
      .sort((left, right) => {
        const leftActive = left.operational_status === "active" ? 0 : 1;
        const rightActive = right.operational_status === "active" ? 0 : 1;
        if (leftActive !== rightActive) return leftActive - rightActive;

        const leftCreated = left.created_at ? parseCreatedAt(left.created_at)?.getTime() ?? 0 : 0;
        const rightCreated = right.created_at
          ? parseCreatedAt(right.created_at)?.getTime() ?? 0
          : 0;
        if (rightCreated !== leftCreated) return rightCreated - leftCreated;
        return right.id - left.id;
      });
  }, [historyData]);

  const emVigorCount = rows.filter((row) => row.operational_status === "active").length;

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.operational_status !== statusFilter) return false;
      if (!query) return true;

      const processed = formatDateTime(
        row.created_at ? parseCreatedAt(row.created_at) : null,
      );
      const start = formatDateTime(
        row.sequencing_start ? parseWallClock(row.sequencing_start) : null,
      );
      const lastDelivery = row.lastDelivery ? formatBillingDay(row.lastDelivery) : "";
      const haystack = [
        String(row.id),
        `#${row.id}`,
        processed?.date,
        processed?.time,
        start?.date,
        start?.time,
        lastDelivery,
        row.created_at,
        row.sequencing_start,
        row.lastDelivery,
        STATUS_LABEL[row.operational_status],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [rows, search, statusFilter]);

  const openResult = (id: number) => {
    navigate({
      pathname: "/resultados",
      search: `?id=${id}`,
    });
  };

  const updateStatus = async (row: HistoryRow, nextStatus: OperationalStatus) => {
    if (nextStatus === row.operational_status || updatingIds.has(row.id)) return;

    const previousStatus = row.operational_status;

    setHistoryData((current) =>
      current.map((item) =>
        item.id === row.id ? { ...item, operational_status: nextStatus } : item,
      ),
    );
    setUpdatingIds((current) => new Set(current).add(row.id));

    try {
      const { data } = await apiClient.patch<{
        id: number;
        operational_status: OperationalStatus;
      }>(`/production-schedule/${row.id}/status`, { status: nextStatus });

      const confirmed = normalizeStatus(data.operational_status);
      setHistoryData((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, operational_status: confirmed } : item,
        ),
      );
      toast.success("Status atualizado com sucesso.", {
        toastId: `status-ok-${row.id}`,
      });
    } catch (error) {
      console.log(error);
      setHistoryData((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, operational_status: previousStatus } : item,
        ),
      );
      toast.error("Não foi possível atualizar o status. Tente novamente.", {
        toastId: `status-error-${row.id}`,
      });
    } finally {
      setUpdatingIds((current) => {
        const next = new Set(current);
        next.delete(row.id);
        return next;
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full w-full flex-col gap-4 overflow-hidden">
        <h1 className="text-lg font-semibold text-[#4e78df] md:text-xl">
          Histórico de Processamentos
        </h1>
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="flex flex-col items-center">
            <div className="mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600"></div>
            <div className="text-lg text-gray-500">Carregando histórico...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col gap-3 overflow-hidden">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
        <div>
          <h1 className="text-lg font-semibold text-[#4e78df] md:text-xl">
            Histórico de Processamentos
          </h1>
          <p className="mt-1 text-xs text-[#667085]">
            Execuções de sequenciamento realizadas no sistema.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-[#dfe4ec] bg-white px-3 py-1.5 text-xs text-[#111827]">
            <strong>{rows.length}</strong>{" "}
            {rows.length === 1 ? "processamento" : "processamentos"}
          </span>
          <span className="rounded-full border border-[#dfe4ec] bg-white px-3 py-1.5 text-xs text-[#111827]">
            <strong>{emVigorCount}</strong> em vigor
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          type="search"
          placeholder="Buscar por ID ou data..."
          className="h-9 w-full rounded-full border border-[#cfd6e1] bg-white px-4 text-sm outline-none focus:border-[#1764ff] sm:max-w-sm"
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
          className="h-9 rounded-lg border border-[#cfd6e1] bg-white px-3 text-sm outline-none focus:border-[#1764ff]"
          aria-label="Filtrar por status"
        >
          <option value="all">Todos</option>
          <option value="simulation">Simulação</option>
          <option value="active">Em Vigor</option>
          <option value="closed">Encerrado</option>
        </select>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-[#dfe4ec] bg-white shadow-sm">
        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-[#667085]">
            Nenhum processamento encontrado.
          </div>
        ) : (
          <table className="w-full min-w-[950px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#dfe4ec] bg-[#fbfcfd] text-left text-xs font-bold text-[#111827]">
                <th className="whitespace-nowrap px-4 py-3">ID</th>
                <th className="whitespace-nowrap px-4 py-3">Processado em</th>
                <th className="whitespace-nowrap px-4 py-3">Data de início do sequenciamento</th>
                <th className="whitespace-nowrap px-4 py-3">Data do último pedido entregue</th>
                <th className="whitespace-nowrap px-4 py-3">Status</th>
                <th className="whitespace-nowrap px-4 py-3">Processamento</th>
                <th className="whitespace-nowrap px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-[#667085]">
                    Nenhum processamento encontrado.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => {
                  const processed = formatDateTime(
                    row.created_at ? parseCreatedAt(row.created_at) : null,
                  );
                  const start = formatDateTime(
                    row.sequencing_start ? parseWallClock(row.sequencing_start) : null,
                  );
                  const isUpdating = updatingIds.has(row.id);

                  return (
                    <tr
                      key={row.id}
                      className={`border-b border-[#dfe4ec] last:border-b-0 ${
                        row.operational_status === "active" ? "bg-[#fbfffc]" : "bg-white"
                      }`}
                    >
                      <td className="px-4 py-3.5 font-bold text-[#344054]">#{row.id}</td>
                      <td className="px-4 py-3.5">
                        <DateCell date={processed?.date ?? null} time={processed?.time} />
                      </td>
                      <td className="px-4 py-3.5">
                        <DateCell date={start?.date ?? null} time={start?.time} />
                      </td>
                      <td className="px-4 py-3.5">
                        <DateCell
                          date={row.lastDelivery ? formatBillingDay(row.lastDelivery) : null}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusSelect
                          value={row.operational_status}
                          disabled={isUpdating}
                          onChange={(next) => {
                            void updateStatus(row, next);
                          }}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-[#f2f4f7] px-2 py-1 text-[11px] font-medium text-[#475467]">
                          Concluído
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openResult(row.id)}
                          className="font-semibold text-[#1764ff] hover:underline"
                        >
                          Ver resultado
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default HistoryPage;
