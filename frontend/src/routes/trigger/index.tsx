import { useTranslation } from '@akinon/akilocale/react';
import type { AkitableData, AkitablePaginationProps } from '@akinon/akitable';
import { Akitable } from '@akinon/akitable';
import { useAppClient } from '@akinon/app-client';
import { Button } from '@akinon/ui-button';
import { Layout } from '@akinon/ui-layout';
import { useMutation } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import {
  getTriggerTaskApiTriggerTaskPostMutationOptions,
  getTriggerTaskApiTriggerTaskPostUrl,
} from '@/api/tasks/tasks';
import { RouteError } from '@/components/route-error';
import { ROUTES } from '@/constants/routes';
import { INITIAL_PAGINATED_DATA, INITIAL_PAGINATION } from '@/constants/table';
import { useClientMutator } from '@/hooks/useClientMutator';
import { useRegisteredTasks } from '@/hooks/useRegisteredTasks';
import { sliceDataByPagination } from '@/lib/table';
import type { TaskListItem } from '@/types/trigger';

import { TriggerModal } from './-trigger-modal';

export const Route = createFileRoute('/trigger/')({
  component: App,
  errorComponent: RouteError,
  // No prefetch here: the loader also runs during server rendering and on
  // hover preloads. `useRegisteredTasks` fetches once per page open.
  loader: () => ({
    crumb: ROUTES.trigger.key,
  }),
});

function App() {
  const { t } = useTranslation('translations');
  const { showToast } = useAppClient();

  const clientMutator = useClientMutator();

  const [selectedRow, setSelectedRow] = useState<TaskListItem | null>(null);
  const [pagination, setPagination] =
    useState<AkitablePaginationProps>(INITIAL_PAGINATION);

  const handlePaginationChange = (page: number, size: number) => {
    const params = { page, size };

    setPagination(params as AkitablePaginationProps);
  };

  const { data: taskListData, isFetching, isPending } = useRegisteredTasks();

  const {
    mutate: mutateTriggerTask,
    isPending: isPendingMutateTrigger,
    isError: isErrorMutateTrigger,
    isSuccess: isSuccessMutateTrigger,
  } = useMutation({
    ...getTriggerTaskApiTriggerTaskPostMutationOptions(),
    mutationFn: ({ data }) =>
      clientMutator({
        data,
        path: getTriggerTaskApiTriggerTaskPostUrl(),
        method: 'POST',
      }),
  });

  const isLoading = isFetching || isPending || isPendingMutateTrigger;

  const taskList = taskListData
    ? {
        results: taskListData,
        count: taskListData.length,
      }
    : INITIAL_PAGINATED_DATA;

  const slicedTaskList = sliceDataByPagination(pagination, taskList);

  const handleRunButtonClick = (row: AkitableData) => () => {
    if (row.args.length) {
      setSelectedRow(row as TaskListItem);
      return;
    }

    mutateTriggerTask({
      data: {
        task_name: row.name as string,
        params: {},
      },
    });
  };

  useEffect(() => {
    if (isErrorMutateTrigger) {
      showToast!(t('trigger.trigger_fail'), 'error');
    }
  }, [isErrorMutateTrigger]);

  useEffect(() => {
    if (isSuccessMutateTrigger) {
      showToast!(t('trigger.trigger_success'), 'success');
    }
  }, [isSuccessMutateTrigger]);

  const renderTriggerColumn = (_: unknown, row: AkitableData) => {
    return (
      <Button type="primary" block onClick={handleRunButtonClick(row)}>
        {t('trigger.run')}
      </Button>
    );
  };

  const columns = [
    {
      title: t('common.name'),
      dataIndex: 'name',
    },
    {
      title: t('trigger.box_title'),
      dataIndex: 'name',
      render: renderTriggerColumn,
    },
  ];

  return (
    <Layout>
      <Layout.Content>
        <Akitable
          pagination={pagination}
          onPaginationChanged={handlePaginationChange}
          data={slicedTaskList}
          isLoading={isLoading}
          header={{ title: t('trigger.box_title') }}
          columns={columns}
          rowKey="id"
        />
      </Layout.Content>

      <TriggerModal selectedRow={selectedRow} setSelectedRow={setSelectedRow} />
    </Layout>
  );
}
