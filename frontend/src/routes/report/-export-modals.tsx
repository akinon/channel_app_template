import {
  Akiform,
  akivalResolver,
  FormItem,
  useFieldArray,
  useForm,
} from '@akinon/akiform';
import { useTranslation } from '@akinon/akilocale/react';
import type { AkitablePaginationProps } from '@akinon/akitable';
import { Akitable } from '@akinon/akitable';
import { akival } from '@akinon/akival';
import { useAppClient } from '@akinon/app-client';
import { Icon } from '@akinon/icons';
import { Button } from '@akinon/ui-button';
import { Input } from '@akinon/ui-input';
import { InputNumber } from '@akinon/ui-input-number';
import { Modal } from '@akinon/ui-modal';
import { Select } from '@akinon/ui-select';
import { Space } from '@akinon/ui-space';
import { useMutation } from '@tanstack/react-query';
import type { Dispatch, SetStateAction } from 'react';
import { useState } from 'react';

import {
  getGetPriceDifferenceReportApiReportsDifferencesPricePostMutationOptions,
  getGetPriceDifferenceReportApiReportsDifferencesPricePostUrl,
  getGetStockDifferenceReportApiReportsDifferencesStockPostMutationOptions,
  getGetStockDifferenceReportApiReportsDifferencesStockPostUrl,
} from '@/api/reports/reports';
import { taskStatusApiTaskStatusTaskIdGet } from '@/api/tasks/tasks';
import {
  DIFFERENCE_TYPES,
  EXPORT_TYPES,
  FORM_ITEM_LABEL_COL,
  getReportExportTypeOptions,
  INITIAL_FORM_FIELD_VALUES,
} from '@/constants/report';
import { INITIAL_PAGINATION } from '@/constants/table';
import { useClientMutator } from '@/hooks/useClientMutator';
import { formatDateTime } from '@/lib/date';
import {
  getExportErrorMessage,
  getExportFileName,
  pollTaskStatus,
} from '@/lib/export';
import { mutator } from '@/lib/mutator';
import { sliceDataByPagination, toPaginatedData } from '@/lib/table';
import type {
  Card,
  DifferencesParams,
  ExportNotSelectedResponse,
  ExportResponse,
  PriceDifferencesBody,
  PriceFormFields,
  StockDifferencesBody,
  StockFormFields,
  TaskStatusResponse,
} from '@/types/report';

type ExportModalProps = {
  selectedCard: Card | null;
  setSelectedCard: Dispatch<SetStateAction<Card | null>>;
};

type ExportNotSelectedState = {
  results: Array<ExportNotSelectedResponse>;
  count: number;
};

export const ExportModals = ({
  selectedCard,
  setSelectedCard,
}: ExportModalProps) => {
  const { showToast } = useAppClient();
  const { t, i18n } = useTranslation('translations');

  const clientMutator = useClientMutator();

  const [pagination, setPagination] =
    useState<AkitablePaginationProps>(INITIAL_PAGINATION);
  const [exportNotSelectedResult, setExportNotSelectedResult] =
    useState<ExportNotSelectedState | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const schema = akival.object().shape({
    export_type: akival
      .mixed<keyof typeof EXPORT_TYPES>()
      .oneOf(Object.keys(EXPORT_TYPES) as Array<keyof typeof EXPORT_TYPES>),
    fields: akival
      .array()
      .of(
        akival.object({
          pk: akival
            .number()
            .required(
              t('common.is_required', {
                field: t('common.pk'),
              })
            )
            .min(0, t('common.enter_positive_number')),
          price:
            selectedCard?.key === DIFFERENCE_TYPES.price
              ? akival
                  .number()
                  .required(
                    t('common.is_required', {
                      field: t('common.price'),
                    })
                  )
                  .min(0, t('common.enter_positive_number'))
                  .typeError(t('common.enter_positive_number'))
              : akival.number().notRequired(),
          stock:
            selectedCard?.key === DIFFERENCE_TYPES.stock
              ? akival
                  .number()
                  .required(
                    t('common.is_required', {
                      field: t('common.stock'),
                    })
                  )
                  .min(0, t('common.enter_positive_number'))
                  .typeError(t('common.enter_positive_number'))
              : akival.number().notRequired(),
          sku: akival.string().required(
            t('common.is_required', {
              field: t('common.sku'),
            })
          ),
        })
      )
      .required(),
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { isValid },
  } = useForm({
    resolver: akivalResolver(schema),
    mode: 'onChange',
    defaultValues: {
      export_type: undefined,
      fields: [INITIAL_FORM_FIELD_VALUES],
    },
  });

  const { fields, remove, append } = useFieldArray({
    control,
    name: 'fields',
  });

  const addField = () => append(INITIAL_FORM_FIELD_VALUES);

  const removeField = (index: number) => () => remove(index);

  const handleClose = () => {
    setSelectedCard(null);
    setExportNotSelectedResult(null);
    reset({
      export_type: undefined,
      fields: [INITIAL_FORM_FIELD_VALUES],
    });
  };

  const handlePaginationChange = (page: number, size: number) => {
    const params = { page, size };

    setPagination(params as AkitablePaginationProps);
  };

  const { mutateAsync: mutatePrice, isPending: isPendingPrice } = useMutation({
    ...getGetPriceDifferenceReportApiReportsDifferencesPricePostMutationOptions(),
    mutationFn: ({ data, params }) =>
      clientMutator({
        data,
        path: getGetPriceDifferenceReportApiReportsDifferencesPricePostUrl(
          params
        ),
        method: 'POST',
      }),
  });

  const { mutateAsync: mutateStock, isPending: isPendingStock } = useMutation({
    ...getGetStockDifferenceReportApiReportsDifferencesStockPostMutationOptions(),
    mutationFn: ({ data, params }) =>
      clientMutator({
        data,
        path: getGetStockDifferenceReportApiReportsDifferencesStockPostUrl(
          params
        ),
        method: 'POST',
      }),
  });
  const isLoading = isPendingPrice || isPendingStock || isExporting;

  // `filePath` is the download path returned by the API
  // (e.g. /api/exports/price/price_differences_20261214_121248.csv).
  // It is validated server-side before the request is proxied.
  const handleDownloadCSV = async (filePath: string) => {
    const arrayBuffer = await mutator<ArrayBuffer>(filePath, {
      headers: {
        responseType: 'blob',
      },
    });

    const blob = new Blob([arrayBuffer], { type: 'text/csv;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);

    const downloadLink = document.createElement('a');
    downloadLink.href = blobUrl;
    downloadLink.download = getExportFileName(filePath);
    downloadLink.click();

    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  };

  const handleAsyncExportSubmission = async (response: TaskStatusResponse) => {
    const result = await pollTaskStatus(response.task_id, {
      fetchStatus: async (taskId) =>
        (await taskStatusApiTaskStatusTaskIdGet(
          taskId
        )) as unknown as TaskStatusResponse,
    });

    await handleDownloadCSV(result.file_path);
  };

  const handleExportNotSelectedSubmission = (response: unknown) => {
    setExportNotSelectedResult(
      toPaginatedData<ExportNotSelectedResponse>(response)
    );

    reset({
      export_type: undefined,
      fields: [INITIAL_FORM_FIELD_VALUES],
    });
  };

  const mutate = async ({
    data,
    differenceType,
    params,
  }: {
    data: akival.InferType<typeof schema>;
    differenceType: keyof typeof DIFFERENCE_TYPES;
    params: DifferencesParams;
  }) => {
    const isPrice = differenceType === DIFFERENCE_TYPES.price;

    const items = data.fields as
      | Array<PriceFormFields>
      | Array<StockFormFields>;

    return isPrice
      ? await mutatePrice({
          data: { items } as PriceDifferencesBody,
          params,
        })
      : await mutateStock({
          data: { items } as StockDifferencesBody,
          params,
        });
  };

  const onSubmit = async (data: akival.InferType<typeof schema>) => {
    if (!selectedCard) return;

    setIsExporting(true);

    try {
      const isExport = data.export_type === EXPORT_TYPES.export.value;
      const isAsyncExport =
        data.export_type === EXPORT_TYPES.async_export.value;
      const isExportNotSelected = !isExport && !isAsyncExport;
      const differenceType = selectedCard.key as keyof typeof DIFFERENCE_TYPES;
      const params = {
        ...(isExport ? { export: true } : {}),
        ...(isAsyncExport ? { export: true, async_export: true } : {}),
      };

      const response = await mutate({ data, differenceType, params });

      if (isExportNotSelected) {
        handleExportNotSelectedSubmission(response);
        return;
      }

      if (isExport) {
        const exportResponse = response as unknown as ExportResponse;
        await handleDownloadCSV(exportResponse.file_path);
      }

      if (isAsyncExport) {
        await handleAsyncExportSubmission(
          response as unknown as TaskStatusResponse
        );
      }
      handleClose();
    } catch (error) {
      showToast!(getExportErrorMessage(error, t), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const columns = [
    {
      title: t('common.pk'),
      dataIndex: 'product_pk',
    },
    {
      title: t('common.sku'),
      dataIndex: 'product_sku',
    },
    {
      title: t(`report.${selectedCard?.key}_difference`),
      dataIndex: `${selectedCard?.key}_difference`,
    },
    {
      title: t('common.updated_at'),
      dataIndex: 'updated_at',
      render: (date: string) => formatDateTime(date, i18n.language),
    },
  ];

  return (
    <Modal
      open={!!selectedCard}
      title={selectedCard ? t(selectedCard.label) : ''}
      closable
      maskClosable
      destroyOnClose
      centered
      footer={null}
      onCancel={handleClose}
      width={exportNotSelectedResult ? 750 : 550}
    >
      {exportNotSelectedResult ? (
        <Akitable
          pagination={pagination}
          onPaginationChanged={handlePaginationChange}
          data={sliceDataByPagination(pagination, exportNotSelectedResult)}
          isLoading={false}
          header={{
            title: selectedCard ? t(selectedCard.label) : '',
          }}
          emptyState={{ description: t('report.no_differences') }}
          rowKey="product_pk"
          columns={columns}
        />
      ) : (
        <Akiform
          layout="horizontal"
          onFinish={handleSubmit(onSubmit)}
          disabled={isLoading}
        >
          <FormItem
            name="export_type"
            control={control as any}
            rootClassName="w-full"
          >
            <Select
              rootClassName="w-full"
              placeholder={t('common.export_type')}
              options={getReportExportTypeOptions(t)}
            />
          </FormItem>

          {fields.map((field, index: number) => (
            <Space size="small" direction="horizontal" key={field.id}>
              <FormItem
                name={`fields.${index}.pk`}
                label={t('common.pk')}
                control={control as any}
                required
                labelCol={FORM_ITEM_LABEL_COL}
              >
                <InputNumber
                  placeholder={t('common.pk')}
                  size="large"
                  className="w-full"
                />
              </FormItem>
              {selectedCard?.key === DIFFERENCE_TYPES.price && (
                <FormItem
                  name={`fields.${index}.price`}
                  label={t('common.price')}
                  control={control as any}
                  required
                  labelCol={FORM_ITEM_LABEL_COL}
                >
                  <InputNumber
                    placeholder={t('common.price')}
                    size="large"
                    className="w-full"
                  />
                </FormItem>
              )}
              {selectedCard?.key === DIFFERENCE_TYPES.stock && (
                <FormItem
                  name={`fields.${index}.stock`}
                  label={t('common.stock')}
                  control={control as any}
                  required
                  labelCol={FORM_ITEM_LABEL_COL}
                >
                  <InputNumber
                    placeholder={t('common.stock')}
                    size="large"
                    className="w-full"
                  />
                </FormItem>
              )}
              <FormItem
                name={`fields.${index}.sku`}
                label={t('common.sku')}
                control={control as any}
                required
                labelCol={FORM_ITEM_LABEL_COL}
              >
                <Input
                  placeholder={t('common.sku')}
                  size="large"
                  className="w-full"
                />
              </FormItem>

              <Icon
                icon="plus"
                onClick={addField}
                color="var(--color-green-500)"
                className="cursor-pointer mt-8"
              />
              {fields.length > 1 && (
                <Icon
                  icon="minus"
                  onClick={removeField(index)}
                  color="var(--color-red-500)"
                  className="cursor-pointer mt-8"
                />
              )}
            </Space>
          ))}

          <Button
            type="primary"
            htmlType="submit"
            disabled={isLoading || !isValid}
            loading={isLoading}
            className="w-72 mt-5"
          >
            {t('common.export')}
          </Button>
        </Akiform>
      )}
    </Modal>
  );
};
