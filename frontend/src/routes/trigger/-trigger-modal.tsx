import {
  Akiform,
  akivalResolver,
  FormItem,
  useFieldArray,
  useForm,
} from '@akinon/akiform';
import { useTranslation } from '@akinon/akilocale/react';
import { akival } from '@akinon/akival';
import { useAppClient } from '@akinon/app-client';
import { Icon } from '@akinon/icons';
import { Button } from '@akinon/ui-button';
import { Input } from '@akinon/ui-input';
import { InputNumber } from '@akinon/ui-input-number';
import { Flex } from '@akinon/ui-layout';
import { Modal } from '@akinon/ui-modal';
import { Select } from '@akinon/ui-select';
import { Space } from '@akinon/ui-space';
import { Text } from '@akinon/ui-typography';
import { useMutation } from '@tanstack/react-query';
import type { Dispatch, SetStateAction } from 'react';
import { useEffect, useState } from 'react';

import {
  getTriggerTaskApiTriggerTaskPostMutationOptions,
  getTriggerTaskApiTriggerTaskPostUrl,
} from '@/api/tasks/tasks';
import {
  EXPORT_TYPE_CONFIG,
  EXPORT_TYPES,
  FORM_ITEM_LABEL_COL,
  getExportTypeOptions,
  INITIAL_FIELDS,
} from '@/constants/trigger';
import { useClientMutator } from '@/hooks/useClientMutator';
import type { FormData, TaskListItem } from '@/types/trigger';

type TriggerModalProps = {
  selectedRow: TaskListItem | null;
  setSelectedRow: Dispatch<SetStateAction<TaskListItem | null>>;
};

export const TriggerModal = ({
  selectedRow,
  setSelectedRow,
}: TriggerModalProps) => {
  const { showToast } = useAppClient();
  const { t } = useTranslation('translations');

  const clientMutator = useClientMutator();

  const [exportType, setExportType] = useState<
    FormData['export_type'] | undefined
  >(undefined);

  const { name } = selectedRow || ({} as TaskListItem);

  const {
    mutate: triggerTask,
    isPending,
    isError,
    isSuccess,
  } = useMutation({
    ...getTriggerTaskApiTriggerTaskPostMutationOptions(),
    mutationFn: ({ data }) =>
      clientMutator({
        data,
        path: getTriggerTaskApiTriggerTaskPostUrl(),
        method: 'POST',
      }),
  });

  const schema = akival.object().shape({
    export_type: akival
      .mixed<FormData['export_type']>()
      .oneOf(Object.values(EXPORT_TYPES) as Array<FormData['export_type']>)
      .required(t('common.export_type')),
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
          stock:
            exportType === EXPORT_TYPES.EXPORT
              ? akival
                  .number()
                  .required(
                    t('common.is_required', {
                      field: t(`common.stock`),
                    })
                  )
                  .min(0, t('common.enter_positive_number'))
              : akival.number().notRequired(),
          price:
            exportType === EXPORT_TYPES.ASYNC_EXPORT
              ? akival
                  .number()
                  .required(
                    t('common.is_required', {
                      field: t(`common.price`),
                    })
                  )
                  .min(0, t('common.enter_positive_number'))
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
  });

  const { fields, remove, append } = useFieldArray({
    control,
    name: 'fields',
  });

  const addField = () => {
    if (!exportType) return;

    append(INITIAL_FIELDS);
  };

  const removeField = (index: number) => () => remove(index);

  const handleExportTypeChange = (value: string | boolean | number) => {
    const selectedExportType = value as FormData['export_type'];
    setExportType(selectedExportType);

    reset({
      export_type: selectedExportType,
      fields: [INITIAL_FIELDS],
    });
  };

  const onCancel = () => {
    reset({
      export_type: undefined,
      fields: [],
    });
    setSelectedRow(null);
    setExportType(undefined);
  };

  const onSubmit = (data: akival.InferType<typeof schema>) => {
    triggerTask({
      data: {
        task_name: name,
        params: {
          export_type: data.export_type,
          products: data.fields as FormData['fields'],
        },
      },
    });
  };

  useEffect(() => {
    if (isError) {
      showToast!(t('trigger.trigger_fail'), 'error');
    }
  }, [isError]);

  useEffect(() => {
    if (isSuccess) {
      showToast!(t('trigger.trigger_success'), 'success');
      onCancel();
    }
  }, [isSuccess]);

  return (
    <Modal
      open={!!selectedRow}
      title={t('trigger.box_title') + ` - ${name}`}
      closable
      maskClosable
      destroyOnClose
      centered
      footer={null}
      onCancel={onCancel}
      className="trigger-modal"
    >
      <Text>{t('trigger.trigger_modal_desc')}</Text>
      <Flex vertical gap={18} className="py-5">
        <Akiform
          layout="horizontal"
          onFinish={handleSubmit(onSubmit)}
          disabled={isPending}
        >
          <FormItem
            name="export_type"
            control={control as any}
            rootClassName="w-full"
            label={t('common.export_type')}
            required
            labelCol={FORM_ITEM_LABEL_COL}
          >
            <Select
              rootClassName="w-full"
              placeholder={t('common.export_type')}
              options={getExportTypeOptions(t)}
              onChange={handleExportTypeChange}
              value={exportType}
            />
          </FormItem>
          {!!exportType &&
            fields.map((field, index: number) => (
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
                <FormItem
                  name={`fields.${index}.${EXPORT_TYPE_CONFIG[exportType].key}`}
                  label={t(`common.${EXPORT_TYPE_CONFIG[exportType].key}`)}
                  control={control as any}
                  required
                  labelCol={FORM_ITEM_LABEL_COL}
                >
                  <InputNumber
                    placeholder={t(
                      `common.${EXPORT_TYPE_CONFIG[exportType].key}`
                    )}
                    size="large"
                    className="w-full"
                  />
                </FormItem>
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
            disabled={isPending || !isValid}
            loading={isPending}
            className="w-72 mt-5"
          >
            {t('trigger.run')}
          </Button>
        </Akiform>
      </Flex>
    </Modal>
  );
};
