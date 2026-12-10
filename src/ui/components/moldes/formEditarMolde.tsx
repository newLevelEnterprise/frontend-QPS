import { ErrorMessage } from "@hookform/error-message";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";
import { Controller, useForm } from "react-hook-form";
import Select from "react-select";
import { toast } from "react-toastify";
import { hideMoldFields } from "../../../config/featureFlags";
import {
  criarmoldesSchema,
  type ICriarMoldesBody,
} from "../../../schemas/moldes";
import type { IMoldes } from "../../../types/Moldes";
import type { IProduto } from "../../../types/Produto";
import { apiClient } from "../../../utils/apiClient";
import { naturalCompare } from "../../../utils/textSearch";
import Button from "../Button";
import FormErrorMessage from "../forms/FormErrorMessage";

interface IFormEditarMoldeProps {
  molde: IMoldes;
  setEditarMolde: Dispatch<SetStateAction<boolean>>;
  setMolde: () => void;
}

function FormEditarMolde({
  setEditarMolde,
  setMolde,
  molde,
}: IFormEditarMoldeProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
  } = useForm<ICriarMoldesBody>({
    resolver: zodResolver(criarmoldesSchema),
    defaultValues: {
      name: molde.name,
      products: molde.products.map((prod) => prod.id) || [],
      total_cavities: molde.total_cavities ? String(molde.total_cavities) : "",
      open_cavities: molde.open_cavities ? String(molde.open_cavities) : "",
      scrap: molde.scrap ? String(molde.scrap) : "",
      closed_cavity_risk: molde.closed_cavity_risk
        ? String(molde.closed_cavity_risk)
        : "",
    },
  });

  const { data: products, isFetching } = useQuery({
    queryKey: ["get", "all", "products"],
    queryFn: async () => {
      const { data } = await apiClient.get<IProduto[]>("/products/");
      return data.filter((product) => product.is_simple !== false);
    },
  });

  const onSubmit = async (data: ICriarMoldesBody) => {
    try {
      const fabricableIds = new Set((products ?? []).map((product) => product.id));
      await apiClient.put<IMoldes>(`/molds/${molde.id}`, {
        name: data.name,
        products: data.products.filter((productId) => fabricableIds.has(productId)),
        total_cavities: Number(data.total_cavities),
        open_cavities: Number(data.open_cavities),
        scrap: parseFloat(data.scrap),
        closed_cavity_risk: parseFloat(data.closed_cavity_risk),
      });
      setMolde();
      toast.success("Molde atualizado com sucesso!");
      setEditarMolde(false);
    } catch (error) {
      console.error("Erro ao atualizar molde:", error);
      toast.error("Erro ao atualizar molde. Tente novamente.");
    }
  };

  const productOptions = [...(products ?? [])]
    .sort((a, b) => naturalCompare(a.name, b.name))
    .map((product) => ({
      value: product.id,
      label: product.name,
    }));

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex w-full max-w-full flex-col gap-6 my-4 max-h-[calc(90vh-5rem)]"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-1 flex flex-col gap-4">
        <div className="w-full flex flex-col gap-3">
          <label
            htmlFor="nome"
            className="text-[#212A4F] font-semibold truncate text-ellipsis text-sm"
          >
            Nome
          </label>
          <div className="flex gap-1 border border-gray-300 rounded-lg p-4">
            <input
              id="nome"
              placeholder="Nome do molde"
              type="text"
              className="w-full outline-none border-b border-[#A4AABC]"
              {...register("name")}
            />
          </div>
          {errors.name && (
            <ErrorMessage
              errors={errors}
              name="name"
              render={({ message }) => <FormErrorMessage message={message} />}
            />
          )}
        </div>

        <div className="flex flex-col gap-6 md:flex-row">
          <div className="w-full min-w-0 flex flex-col gap-3">
            <label
              htmlFor="totalCavidades"
              className="text-[#212A4F] font-semibold truncate text-ellipsis text-sm"
            >
              Produto
            </label>
            <div className="flex gap-1 border border-gray-300 rounded-lg p-4 min-w-0 overflow-hidden">
              <Controller
                name="products"
                control={control}
                render={({ field }) => (
                  <Select
                    className="w-full min-w-0"
                    classNamePrefix="molde-products"
                    options={productOptions}
                    isLoading={isFetching}
                    placeholder="Selecione os produtos"
                    onChange={(value) =>
                      field.onChange(value.map((v) => v?.value).filter(Boolean))
                    }
                    defaultValue={molde.products
                      .map((prodId) => {
                        const prod = products?.find((p) => p.id === prodId.id);
                        return prod
                          ? { value: prod.id, label: prod.name }
                          : null;
                      })
                      .filter(Boolean)}
                    isMulti
                    menuPortalTarget={
                      typeof document !== "undefined" ? document.body : null
                    }
                    menuPosition="fixed"
                    styles={{
                      container: (base) => ({ ...base, width: "100%", maxWidth: "100%" }),
                      control: (base) => ({ ...base, maxWidth: "100%" }),
                      valueContainer: (base) => ({
                        ...base,
                        flexWrap: "wrap",
                        maxHeight: "140px",
                        overflowY: "auto",
                      }),
                      multiValue: (base) => ({
                        ...base,
                        maxWidth: "100%",
                      }),
                      multiValueLabel: (base) => ({
                        ...base,
                        whiteSpace: "normal",
                        overflowWrap: "anywhere",
                      }),
                      menuPortal: (base) => ({ ...base, zIndex: 60 }),
                    }}
                  />
                )}
              />
            </div>
            {errors.products && (
              <ErrorMessage
                errors={errors}
                name="products"
                render={({ message }) => <FormErrorMessage message={message} />}
              />
            )}
          </div>
          {!hideMoldFields && (
            <div className="w-full flex flex-col gap-3">
              <label
                htmlFor="totalCavidades"
                className="text-[#212A4F] font-semibold truncate text-ellipsis text-sm"
              >
                Total Cavidades
              </label>
              <div className="flex gap-1 border border-gray-300 rounded-lg p-4">
                <input
                  id="totalCavidades"
                  placeholder="Total de Cavidades"
                  type="number"
                  className="w-full outline-none border-b border-[#A4AABC]"
                  {...register("total_cavities")}
                />
              </div>
              {errors.total_cavities && (
                <ErrorMessage
                  errors={errors}
                  name="total_cavities"
                  render={({ message }) => <FormErrorMessage message={message} />}
                />
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6 md:flex-row">
          {!hideMoldFields && (
            <div className="w-full flex flex-col gap-3">
              <label
                htmlFor="cavidadesAbertas"
                className="text-[#212A4F] font-semibold truncate text-ellipsis text-sm"
              >
                Cavidades Abertas
              </label>
              <div className="flex gap-1 border border-gray-300 rounded-lg p-4">
                <input
                  id="cavidadesAbertas"
                  placeholder="Cavidades Abertas"
                  type="number"
                  className="w-full outline-none border-b border-[#A4AABC]"
                  {...register("open_cavities")}
                />
              </div>
              {errors.open_cavities && (
                <ErrorMessage
                  errors={errors}
                  name="open_cavities"
                  render={({ message }) => <FormErrorMessage message={message} />}
                />
              )}
            </div>
          )}
          <div className="w-full flex flex-col gap-3">
            <label
              htmlFor="refugo"
              className="text-[#212A4F] font-semibold truncate text-ellipsis text-sm"
            >
              % Refugo
            </label>
            <div className="flex gap-1 border border-gray-300 rounded-lg p-4">
              <input
                id="refugo"
                placeholder="Refugo"
                type="number"
                step={0.01}
                className="w-full outline-none border-b border-[#A4AABC]"
                {...register("scrap")}
              />
            </div>
            {errors.scrap && (
              <ErrorMessage
                errors={errors}
                name="scrap"
                render={({ message }) => <FormErrorMessage message={message} />}
              />
            )}
          </div>
        </div>

        {hideMoldFields ? (
          <>
            <input type="hidden" {...register("total_cavities")} />
            <input type="hidden" {...register("open_cavities")} />
            <input type="hidden" {...register("closed_cavity_risk")} />
          </>
        ) : (
          <div className="w-full flex flex-col gap-3">
            <label
              htmlFor="riscoDeCavidade"
              className="text-[#212A4F] font-semibold truncate text-ellipsis text-sm"
            >
              % Risco de cav. fechada
            </label>
            <div className="flex gap-1 border border-gray-300 rounded-lg p-4">
              <input
                id="cavityRisk"
                placeholder="% Risco de cav. fechada"
                type="number"
                step={0.01}
                className="w-full outline-none border-b border-[#A4AABC]"
                {...register("closed_cavity_risk")}
              />
            </div>
            {errors.closed_cavity_risk && (
              <ErrorMessage
                errors={errors}
                name="closed_cavity_risk"
                render={({ message }) => <FormErrorMessage message={message} />}
              />
            )}
          </div>
        )}
      </div>

      <div className="w-full flex shrink-0 justify-end gap-2 border-t border-gray-100 pt-4">
        <button
          type="button"
          onClick={() => setEditarMolde(false)}
          className="cursor-pointer rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700"
        >
          Cancelar
        </button>
        <Button
          title="Ok"
          disable={isSubmitting || !isValid}
          isLoading={isSubmitting}
          type="submit"
        />
      </div>
    </form>
  );
}

export default FormEditarMolde;
