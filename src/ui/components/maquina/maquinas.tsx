import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { useMemo, useState } from "react";
import { CiCirclePlus } from "react-icons/ci";
import { IoSearchSharp } from "react-icons/io5";
import { useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { hideMoldFields } from "../../../config/featureFlags";
import type { ICompositionLine, IMaquinas } from "../../../types/Maquina";
import { apiClient } from "../../../utils/apiClient";
import { matchesSearch, naturalCompare } from "../../../utils/textSearch";
import Loader from "../Loader";
import Modal from "../modal";
import XlsxUpload from "../XlsxUpload";
import CalendarioLinha from "../linha-producao/calendarioLinha";
import FormEditarMaquina from "./formEditarMaquina";
import FormNovaMaquina from "./formNovaMaquina";
import FormSetup from "./formSetup";

export interface ResponseOfProductsSetups {
  id: number;
  name: string;
  setup_time: number;
  from_composition_line: {
    id: number;
    mold_name: string;
    product_name: string;
    name: string;
  };
  to_composition_line: {
    id: number;
    mold_name: string;
    product_name: string;
    name: string;
  };
}

type IEditMaquinaState = IMaquinas & {
  linhaId?: string | number;
  mold_id?: number;
  product_id?: number;
  product_name?: string;
  machines?: ICompositionLine["machines"];
};

function Maquina() {
  const { linhaId } = useParams();
  const queryClient = useQueryClient();
  const [novaMaquina, setNovaMaquina] = useState<boolean>(false);
  const [editarMaquina, setEditarMaquina] = useState<boolean>(false);
  const [setup, setSetup] = useState<{ nome: string; id: number } | null>(null);
  const [setupUploadModal, setSetupUploadModal] = useState<boolean>(false);
  const [isDownloadingSetup, setIsDownloadingSetup] = useState(false);
  const [aba, setAba] = useState<"dados" | "calendario">("dados");
  const [busca, setBusca] = useState("");

  const { data: linhaProd, isFetching } = useQuery({
    queryKey: ["get", "all", "linhaprod", linhaId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        name: string;
        id: number;
        composition_lines: ICompositionLine[];
      }>(`/production-lines/${linhaId}`);
      return data;
    },
  });

  const { data: setupMatrix, isFetching: isFetchingSetupMatrix } = useQuery({
    queryKey: ["get", "all", "setupMatrix", linhaId],
    queryFn: async () => {
      const { data } = await apiClient.get<ResponseOfProductsSetups[]>(
        `/setup-matrix/production-line/${linhaId}`,
      );
      return data;
    },
  });

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/composition-lines/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["get", "all", "linhaprod", linhaId],
      });
      queryClient.invalidateQueries({
        queryKey: ["get", "all", "setupMatrix", linhaId],
      });
    },
    onError: () => {
      toast.error("Erro ao deletar a máquina. Tente novamente mais tarde.");
    },
  });

  const [maquina, setMaquina] = useState<IEditMaquinaState>({
    id: 0,
    name: "",
    disponibilidade: 0,
    codMolde: "",
    produto: "",
  });

  const downloadSetupMatrix = async () => {
    if (!linhaId) return;
    try {
      setIsDownloadingSetup(true);
      const response = await apiClient.get<Blob>(
        `/template/setup-matrix/${linhaId}`,
        { responseType: "blob" },
      );
      const disposition = String(response.headers["content-disposition"] ?? "");
      const filename =
        disposition.match(/filename="([^"]+)"/)?.[1] ||
        `setup_matrix_linha_${linhaId}.xlsx`;
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      let message = "Erro ao baixar a matriz de setup.";
      if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
        try {
          const payload = JSON.parse(await error.response.data.text());
          if (typeof payload.detail === "string" && payload.detail.trim()) {
            message = payload.detail;
          }
        } catch {
          message = "Erro ao baixar a matriz de setup.";
        }
      }
      toast.error(message);
    } finally {
      setIsDownloadingSetup(false);
    }
  };

  const machineColumns = Array.from(
    new Map(
      (linhaProd?.composition_lines ?? [])
        .flatMap((compositionLine) => compositionLine.machines ?? [])
        .map((machine) => [machine.id, machine]),
    ).values(),
  );

  const compositionLines = useMemo(() => {
    const sorted = [...(linhaProd?.composition_lines ?? [])].sort((a, b) =>
      naturalCompare(a.mold_name ?? "", b.mold_name ?? ""),
    );
    return sorted.filter((item) => {
      if (!busca.trim()) return true;
      return (
        matchesSearch(item.mold_name, busca) ||
        matchesSearch(item.product_name, busca)
      );
    });
  }, [linhaProd?.composition_lines, busca]);

  return (
    <div className="w-full bg-white rounded-md shadow p-4 overflow-auto">
      <Modal.Root isVisible={novaMaquina}>
        <Modal.Container className="w-[min(640px,95vw)] max-h-[90vh] overflow-hidden">
          <Modal.Header
            title="Adicionar molde e produto na linha"
            onClose={() => setNovaMaquina(false)}
          />
          <FormNovaMaquina
            linhaId={linhaId}
            setMaquina={() => {
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "linhaprod", linhaId],
              });
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "setupMatrix", linhaId],
              });
            }}
            setNovaMaquina={setNovaMaquina}
          />
        </Modal.Container>
      </Modal.Root>
      <Modal.Root isVisible={editarMaquina}>
        <Modal.Container className="w-[min(640px,95vw)] max-h-[90vh] overflow-hidden">
          <Modal.Header
            title="Editar Linha"
            onClose={() => setEditarMaquina(false)}
          />
          <FormEditarMaquina
            setMaquina={() => {
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "linhaprod", linhaId],
              });
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "setupMatrix", linhaId],
              });
            }}
            setEditarMaquina={setEditarMaquina}
            maquina={maquina}
          />
        </Modal.Container>
      </Modal.Root>
      <Modal.Root isVisible={!!setup} full>
        <Modal.Container className="w-[min(560px,95vw)] max-h-[90vh] overflow-hidden">
          <Modal.Header
            title={setup?.nome || ""}
            onClose={() => setSetup(null)}
          />
          <FormSetup
            onClose={setSetup}
            linhaId={linhaId}
            setups={
              setupMatrix?.filter(
                (item) => item.from_composition_line.id === setup?.id,
              ) || []
            }
            isLoadingProducts={isFetchingSetupMatrix}
          />
        </Modal.Container>
      </Modal.Root>
      <Modal.Root isVisible={setupUploadModal}>
        <Modal.Container>
          <Modal.Header
            title="Upload setup"
            onClose={() => setSetupUploadModal(false)}
          />
          <XlsxUpload
            endpoint={`setup-matrix-xlsx/${String(linhaId ?? "")}`}
            onRevalidate={() => {
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "linhaprod", linhaId],
              });
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "setupMatrix", linhaId],
              });
            }}
            onClose={() => setSetupUploadModal(false)}
            mainDivClassName="shadow-none h-auto bg-transparent p-0"
            uploaderContainerClassName="h-[96px]"
          />
        </Modal.Container>
      </Modal.Root>
      {(isFetching || isFetchingSetupMatrix) && (
        <Loader message="Carregando a sua linha de Produção ..." />
      )}
      {!isFetching && !linhaProd && (
        <div>
          <h1>Linha de Produção não encontrada</h1>
        </div>
      )}
      {!isFetching && (
        <>
          <div className="flex justify-between items-center">
            <h1 className="text-xl text-[#5B85D5] font-bold">
              {linhaProd?.name}
            </h1>
            <div className="space-x-4">
              <button
                onClick={() => setSetupUploadModal(true)}
                className="px-4 py-1 bg-blue-300 hover:bg-blue-400 transition-colors duration-150 cursor-pointer text-white rounded-md"
              >
                Upload setup
              </button>
              <button
                type="button"
                disabled={isDownloadingSetup || !linhaId}
                onClick={downloadSetupMatrix}
                className="px-4 py-1 bg-blue-300 hover:bg-blue-400 transition-colors duration-150 cursor-pointer text-white rounded-md disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDownloadingSetup ? "Baixando..." : "Download setup"}
              </button>
            </div>
          </div>
          <div className="flex gap-6 border-b border-gray-200 mt-4">
            <button
              type="button"
              onClick={() => setAba("dados")}
              className={`pb-2 text-sm md:text-base cursor-pointer ${
                aba === "dados"
                  ? "border-b-2 border-[#5B85D5] text-[#5B85D5] font-bold"
                  : "text-gray-500"
              }`}
            >
              Informações da Linha
            </button>
            <button
              type="button"
              onClick={() => setAba("calendario")}
              className={`pb-2 text-sm md:text-base cursor-pointer ${
                aba === "calendario"
                  ? "border-b-2 border-[#5B85D5] text-[#5B85D5] font-bold"
                  : "text-gray-500"
              }`}
            >
              Calendário
            </button>
          </div>
          {aba === "calendario" && linhaId && (
            <CalendarioLinha linhaId={linhaId} linhaNome={linhaProd?.name} />
          )}
          {aba === "dados" && (
          <>
          <div className="relative max-w-md mt-4">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <IoSearchSharp className="h-4 w-4 text-gray-400" />
            </div>
            <input
              disabled={(linhaProd?.composition_lines ?? []).length === 0}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              type="text"
              placeholder="Buscar..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="border border-gray-200 rounded-lg overflow-y-auto shadow-sm mt-2 h-fit max-h-[470px] overflow-x-auto">
            <table className="w-full overflow-auto max-h-[470px]">
              <thead>
                <tr className="border-b border-gray-200">
                  {!hideMoldFields && (
                    <th className="sticky top-0 z-10 bg-white px-6 py-4 text-left text-xs md:text-sm font-medium text-gray-700">
                      Nome do Molde
                    </th>
                  )}
                  <th className="sticky top-0 z-10 bg-white px-6 py-4 text-left text-xs md:text-sm font-medium text-gray-700">
                    Produto
                  </th>
                  {!hideMoldFields && (
                    <>
                      <th className="sticky top-0 z-10 bg-white px-6 py-4 text-center text-xs md:text-sm font-medium text-gray-700">
                        Total de Cavidades
                      </th>
                      <th className="sticky top-0 z-10 bg-white px-6 py-4 text-center text-xs md:text-sm font-medium text-gray-700">
                        Cavidades Abertas
                      </th>
                    </>
                  )}
                  {machineColumns.map((machine) => (
                    <th
                      key={machine.id}
                      className="sticky top-0 z-10 bg-white px-6 py-4 text-center text-xs md:text-sm font-medium text-gray-700"
                    >
                      Tempo ciclo {machine.name} (s)
                    </th>
                  ))}
                  <th className="sticky top-0 z-10 bg-white px-6 py-4 text-center text-xs md:text-sm font-medium text-gray-700">
                    % Refugo
                  </th>
                  {!hideMoldFields && (
                    <th className="sticky top-0 z-10 bg-white px-6 py-4 text-center text-xs md:text-sm font-medium text-gray-700">
                      % Absorver riscos de cav. fechadas
                    </th>
                  )}
                  <th className="sticky top-0 z-10 bg-white px-6 py-4 text-right text-xs md:text-sm font-medium text-gray-700">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {compositionLines.map((cp) => (
                  <tr
                    key={cp.id}
                    className="border-b border-gray-200 last:border-b-0"
                  >
                    {!hideMoldFields && (
                      <td className="px-6 py-4 text-xs md:text-sm text-gray-900">
                        {cp.mold_name}
                      </td>
                    )}
                    <td className="px-6 py-4 text-xs md:text-sm text-gray-900">
                      {cp.product_name}
                    </td>
                    {!hideMoldFields && (
                      <>
                        <td className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center">
                          {cp.mold.total_cavities}
                        </td>
                        <td className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center">
                          {cp.mold.open_cavities}
                        </td>
                      </>
                    )}
                    {machineColumns.map((machine) => {
                      const machineInCompositionLine = cp.machines.find(
                        (item) => item.id === machine.id,
                      );

                      return (
                        <td
                          key={`${cp.id}-${machine.id}`}
                          className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center"
                        >
                          {machineInCompositionLine
                            ? machineInCompositionLine.cycle_time
                            : "-"}
                        </td>
                      );
                    })}
                    <td className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center">
                      {cp.mold.scrap}
                    </td>
                    {!hideMoldFields && (
                      <td className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center">
                        {cp.mold.closed_cavity_risk}
                      </td>
                    )}
                    <td className="px-6 py-4 text-right">
                      <div className="w-full flex justify-end gap-2">
                        <button
                          disabled={isPending}
                          onClick={() => {
                            setEditarMaquina(true);
                            setMaquina({
                              id: cp.id,
                              name: cp.product_name,
                              disponibilidade:
                                cp.machines?.[0]?.availability ?? 0,
                              codMolde: String(cp.mold_id),
                              produto:
                                cp.product_id != null
                                  ? String(cp.product_id)
                                  : cp.product_name,
                              linhaId,
                              mold_id: cp.mold_id,
                              product_id: cp.product_id,
                              product_name: cp.product_name,
                              machines: cp.machines,
                            });
                          }}
                          className="text-blue-600 cursor-pointer hover:text-blue-800 text-xs md:text-sm font-medium transition-colors duration-150"
                        >
                          Editar
                        </button>
                        <button
                          disabled={isPending}
                          onClick={() =>
                            setSetup({ nome: cp.product_name, id: cp.id })
                          }
                          className="text-blue-500 cursor-pointer hover:text-blue-700 text-xs md:text-sm font-medium transition-colors duration-150"
                        >
                          Setup
                        </button>
                        <button
                          onClick={() => mutateAsync(cp.id)}
                          disabled={isPending}
                          className="text-red-500 cursor-pointer hover:text-red-700 text-xs md:text-sm font-medium transition-colors duration-150"
                        >
                          Remover
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-4 items-center justify-center mt-4">
            <button
              disabled={isPending}
              onClick={() => {
                setNovaMaquina(true);
                setMaquina({
                  id: 0,
                  name: "",
                  disponibilidade: 0,
                  codMolde: "",
                  produto: "",
                });
              }}
              className="cursor-pointer text-sm md:text-base inline-flex items-center px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-full transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <CiCirclePlus className="w-4 h-4 md:h-6 md:w-6 mr-2" />
              Adicionar molde e produto na linha
            </button>
          </div>
          </>
          )}
        </>
      )}
    </div>
  );
}

export default Maquina;
