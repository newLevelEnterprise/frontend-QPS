import { useQueryClient } from "@tanstack/react-query";
import { type Dispatch, useEffect, useMemo, useState } from "react";
import { IoSearchSharp } from "react-icons/io5";
import { VscLoading } from "react-icons/vsc";
import { toast } from "react-toastify";
import { apiClient } from "../../../utils/apiClient";
import { matchesSearch, naturalCompare } from "../../../utils/textSearch";
import Button from "../Button";

interface ISetupMatrixItem {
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

interface FormSetupProps {
  setups: ISetupMatrixItem[];
  isLoadingProducts?: boolean;
  linhaId?: string;
  onClose: Dispatch<
    React.SetStateAction<{
      nome: string;
      id: number;
    } | null>
  >;
}

interface ISetupRow {
  setup_id: number;
  from_name: string;
  to_name: string;
  mold_name: string;
  product_name: string;
  tempo_setup: number;
}

function FormSetup({
  setups,
  isLoadingProducts = false,
  onClose,
  linhaId,
}: FormSetupProps) {
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [setupProdutos, setSetupProdutos] = useState<ISetupRow[]>([]);
  const [setupOldProdutos, setSetupOldProdutos] = useState<ISetupRow[]>([]);
  const [busca, setBuscaSetup] = useState<string>("");

  const adicionarSetup = async () => {
    try {
      setIsLoading(true);
      const oldBySetupId = new Map(
        setupOldProdutos.map((item) => [item.setup_id, item.tempo_setup]),
      );

      const dirtiedFields = setupProdutos
        .filter((item) => oldBySetupId.get(item.setup_id) !== item.tempo_setup)
        .map((item) => ({
          id: item.setup_id,
          setup_time: item.tempo_setup,
        }));

      const payload = {
        updates: dirtiedFields,
      };

      if (payload.updates.length > 0) {
        await apiClient.put("/setups/batch", payload);
        toast.success("Setup atualizado");
      }
      queryClient.invalidateQueries({
        queryKey: ["get", "all", "setupMatrix", linhaId],
      });
      queryClient.invalidateQueries({
        queryKey: ["get", "all", "linhaprod", linhaId],
      });
      onClose(null);
    } catch (error) {
      console.log(error);
      toast.error("Erro ao atualizar o setup.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const setupsNormalizados: ISetupRow[] = setups.map((item) => {
      const fromName =
        item.from_composition_line.name ||
        `${item.from_composition_line.mold_name} ${item.from_composition_line.product_name}`;

      const toName =
        item.to_composition_line.name ||
        `${item.to_composition_line.mold_name} ${item.to_composition_line.product_name}`;

      return {
        setup_id: item.id,
        from_name: fromName,
        to_name: toName,
        mold_name: item.to_composition_line.mold_name ?? "",
        product_name: item.to_composition_line.product_name ?? "",
        tempo_setup: item.setup_time,
      };
    });

    const setupProdutosFromProps = setupsNormalizados.map((item) => ({
      ...item,
    }));
    const setupOldProdutosFromProps = setupsNormalizados.map((item) => ({
      ...item,
    }));

    setSetupProdutos((atual) => {
      const atualById = new Map(atual.map((item) => [item.setup_id, item]));
      return setupProdutosFromProps
        .filter((item) => item.from_name !== item.to_name)
        .map((item) => {
          const existente = atualById.get(item.setup_id);
          return existente
            ? { ...item, tempo_setup: existente.tempo_setup }
            : item;
        });
    });
    setSetupOldProdutos(
      setupOldProdutosFromProps.filter(
        (item) => item.from_name !== item.to_name,
      ),
    );
  }, [setups]);

  const setupProdutosFiltrados = useMemo(() => {
    return setupProdutos
      .filter((produto) => {
        if (!busca.trim()) return true;
        return (
          matchesSearch(produto.to_name, busca) ||
          matchesSearch(produto.from_name, busca) ||
          matchesSearch(produto.mold_name, busca) ||
          matchesSearch(produto.product_name, busca)
        );
      })
      .sort((a, b) => naturalCompare(a.to_name, b.to_name));
  }, [setupProdutos, busca]);

  return (
    <div className="flex w-full max-w-full flex-col gap-4 my-4 max-h-[calc(90vh-5rem)]">
      <div className="relative w-full shrink-0 md:max-w-md">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <IoSearchSharp className="h-4 w-4 text-gray-400" />
        </div>
        <input
          value={busca}
          onChange={(e) => setBuscaSetup(e.target.value)}
          type="text"
          placeholder="Buscar por molde ou produto..."
          className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      {isLoadingProducts ? (
        <div className="w-full flex-1 flex justify-center items-center">
          <VscLoading size={20} className="animate-spin" />
        </div>
      ) : (
        <div className="w-full min-h-0 flex-1 border border-gray-200 rounded-lg overflow-hidden flex flex-col">
          <div className="flex shrink-0 justify-between items-center gap-3 px-3 py-2 bg-gray-50 border-b border-gray-200">
            <p className="text-xs font-semibold uppercase text-gray-500 tracking-wide">
              Molde e Produto
            </p>
            <p className="text-xs font-semibold uppercase text-gray-500 tracking-wide text-right">
              Tempo (Min)
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-gray-200 pb-3">
            {setupProdutosFiltrados.length === 0 ? (
              <p className="px-3 py-4 text-sm text-gray-500">
                Nenhum setup encontrado.
              </p>
            ) : (
              setupProdutosFiltrados.map((produto) => (
                <div
                  key={produto.setup_id}
                  className="grid grid-cols-[minmax(0,1fr)_130px] gap-3 items-center px-3 py-2"
                >
                  <p className="text-sm text-gray-800 truncate" title={produto.to_name}>
                    {produto.to_name}
                  </p>
                  <input
                    type="number"
                    min={0}
                    className="h-9 w-full px-2 text-right outline-none border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    value={produto.tempo_setup}
                    onChange={(e) => {
                      const nextValue =
                        Number(e.target.value) > 0 ? Number(e.target.value) : 0;
                      setSetupProdutos((prev) =>
                        prev.map((item) =>
                          item.setup_id === produto.setup_id
                            ? { ...item, tempo_setup: nextValue }
                            : item,
                        ),
                      );
                    }}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <div className="w-full flex shrink-0 justify-end border-t border-gray-100 pt-4">
        <Button
          disable={isLoading || isLoadingProducts || setupProdutos.length === 0}
          isLoading={isLoading}
          onClick={adicionarSetup}
          title="Ok"
          type="button"
        />
      </div>
    </div>
  );
}

export default FormSetup;
