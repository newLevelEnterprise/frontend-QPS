import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CiCirclePlus } from "react-icons/ci";
import { IoSearchSharp } from "react-icons/io5";
import { toast } from "react-toastify";
import { apiClient } from "../../../utils/apiClient";
import { matchesSearch } from "../../../utils/textSearch";
import Loader from "../Loader";
import Modal from "../modal";
import FormEditarInsumo from "./formEditarMaquina";
import FormNovoInsumo from "./formNovoInsumo";

function Insumos() {
  const queryClient = useQueryClient();
  const [novoInsumo, setNovoInsumo] = useState<boolean>(false);
  const [editarInsumo, setEditarInsumo] = useState<boolean>(false);

  const [insumo, setInsumo] = useState<{
    nome: string;
    id: number;
    external_id?: string | null;
    lead_time_medio_entrega: number;
    custo_medio: string;
    minimum_stock: number;
  }>({
    id: 0,
    external_id: "",
    nome: "",
    lead_time_medio_entrega: 0,
    custo_medio: "",
    minimum_stock: 0,
  });

  const { data: insumos, isFetching } = useQuery({
    queryKey: ["get", "all", "insumos"],
    queryFn: async () => {
      const { data } = await apiClient.get<
        {
          nome: string;
          id: number;
          external_id?: string | null;
          lead_time_medio_entrega: number;
          custo_medio: string;
          minimum_stock: number;
        }[]
      >("/raw-material/");
      return data;
    },
  });

  const [busca, setBusca] = useState("");

  const { mutateAsync, isPending } = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/raw-material/${id}`);
    },
    onError: (error) => {
      console.error("Erro ao deletar insumo:", error);
      toast.error("Erro ao deletar insumo. Por favor, tente novamente.");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["get", "all", "insumos"],
      });
      toast.success("Insumo deletado com sucesso!");
    },
  });

  const insumosFiltrados = useMemo(() => {
    return (insumos ?? []).filter((item) => {
      if (!busca.trim()) return true;
      return (
        matchesSearch(item.external_id, busca) ||
        matchesSearch(item.nome, busca)
      );
    });
  }, [insumos, busca]);

  return (
    <div className="w-full bg-white rounded-md shadow p-4 overflow-auto">
      <Modal.Root isVisible={novoInsumo}>
        <Modal.Container>
          <Modal.Header
            title="Adicionar Novo Insumo"
            onClose={() => setNovoInsumo(false)}
          />
          <FormNovoInsumo
            setInsumo={() =>
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "insumos"],
              })
            }
            setNovoInsumo={setNovoInsumo}
          />
        </Modal.Container>
      </Modal.Root>
      <Modal.Root isVisible={editarInsumo}>
        <Modal.Container>
          <Modal.Header
            title="Editar Insumo"
            onClose={() => setEditarInsumo(false)}
          />
          <FormEditarInsumo
            setInsumo={() =>
              queryClient.invalidateQueries({
                queryKey: ["get", "all", "insumos"],
              })
            }
            setEditarInsumo={setEditarInsumo}
            insumo={insumo}
          />
        </Modal.Container>
      </Modal.Root>
      <h1 className="text-xl text-[#5B85D5] font-bold">
        Cadastrar Matéria-Prima
      </h1>
      <div className="relative max-w-md mt-4">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <IoSearchSharp className="h-4 w-4 text-gray-400" />
        </div>
        <input
          disabled={(insumos ?? []).length === 0}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          type="text"
          placeholder="Buscar..."
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      {isFetching && <Loader message="Carregando insumos" />}
      {!isFetching && (
        <div className="border border-gray-200 rounded-lg overflow-y-auto shadow-sm mt-2 h-fit max-h-[470px] overflow-x-auto">
          <table className="w-full overflow-auto max-h-[470px]">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="sticky top-0 z-10 bg-white px-6 py-4 text-left text-xs md:text-sm font-medium text-gray-700">
                  Código da Matéria-Prima
                </th>
                <th className="sticky top-0 z-10 bg-white px-6 py-4 text-left text-xs md:text-sm font-medium text-gray-700">
                  Material
                </th>
                <th className="sticky top-0 z-10 bg-white px-6 py-4 text-xs md:text-sm font-medium text-gray-700 text-center">
                  Lead Time Médio de Entrega (dias)
                </th>
                <th className="sticky top-0 z-10 bg-white px-6 py-4 text-xs md:text-sm font-medium text-gray-700 text-center">
                  Custo Médio (R$/Kg)
                </th>
                <th className="sticky top-0 z-10 bg-white px-6 py-4 text-xs md:text-sm font-medium text-gray-700 text-center">
                  Estoque Mínimo
                </th>
                <th className="sticky top-0 z-10 bg-white px-6 py-4 text-right text-xs md:text-sm font-medium text-gray-700">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {insumosFiltrados.map((insumo) => (
                <tr
                  key={insumo.id}
                  className="border-b border-gray-200 last:border-b-0"
                >
                  <td className="px-6 py-4 text-xs md:text-sm text-gray-900">
                    {insumo.external_id || "—"}
                  </td>
                  <td className="px-6 py-4 text-xs md:text-sm text-gray-900">
                    {insumo.nome}
                  </td>
                  <td className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center">
                    {insumo.lead_time_medio_entrega}
                  </td>
                  <td className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center">
                    {insumo.custo_medio}
                  </td>
                  <td className="px-6 py-4 text-xs md:text-sm text-gray-900 text-center">
                    {insumo.minimum_stock ?? 0}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="w-full flex justify-end gap-2">
                      <button
                        onClick={() => {
                          setEditarInsumo(true);
                          setInsumo(insumo);
                        }}
                        className="text-blue-600 cursor-pointer hover:text-blue-800 text-xs md:text-sm font-medium transition-colors duration-150"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => mutateAsync(insumo.id)}
                        disabled={isFetching || isPending}
                        className="text-red-500 cursor-pointer hover:text-red-700 text-xs md:text-sm font-medium transition-colors duration-150"
                      >
                        Deletar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex flex-col gap-4 items-center justify-center mt-4">
        <button
          disabled={isFetching}
          onClick={() => {
            setNovoInsumo(true);
            setInsumo({
              id: 0,
              external_id: "",
              nome: "",
              lead_time_medio_entrega: 0,
              custo_medio: "",
              minimum_stock: 0,
            });
          }}
          className="cursor-pointer text-sm md:text-base inline-flex items-center px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-full transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <CiCirclePlus className="w-4 h-4 md:h-6 md:w-6 mr-2" />
          Adicionar Nova Matéria Prima
        </button>
      </div>
    </div>
  );
}

export default Insumos;
