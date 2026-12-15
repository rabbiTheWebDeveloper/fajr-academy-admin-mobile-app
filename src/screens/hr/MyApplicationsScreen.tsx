import React, { useCallback, useState } from "react";

import { usePermissions } from "@/auth/PermissionContext";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { Banner, Button, Card, EmptyState, ErrorState, Screen, SkeletonCard, SkeletonList } from "@/ui";
import { MyApplicationCard } from "@/screens/hr/applications/ApplicationCards";
import { ApplicationDetailsSheet } from "@/screens/hr/applications/ApplicationDetailsSheet";
import { ApplicationForm } from "@/screens/hr/applications/ApplicationForm";
import { APPLICANT_PAGE_SIZE, E_APPLICATION_MODULE, type ApplicationRow, type MyApplicationsData } from "@/screens/hr/lib/application-config";
import { BusyBlock, ListHeading, ListPager } from "@/screens/hr/parts";

/**
 * E-Application (the website's /application/e-application): the signed-in person writes to the management and follows
 * the answers. Who may apply is the server's answer (`viewer.canApply`): everyone except admins, super admins and
 * accounts holding "*", who answer applications instead. No permission is needed to open it.
 */
export default function MyApplicationsScreen() {
  const nav = useNav();
  const { can } = usePermissions();
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ApplicationRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<MyApplicationsData>("/api/applications", { page, limit: APPLICANT_PAGE_SIZE });

  const viewer = data?.viewer;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  // A new page is loading while the last answer stays on screen
  const busy = loading && !!data;

  const openApplication = useCallback((application: ApplicationRow) => {
    setDetail(application);
    setDetailOpen(true);
  }, []);

  /** A new application goes to the top of the list, which is page 1 */
  const submitted = () => {
    if (page !== 1) setPage(1);
    else void reload();
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonCard lines={6} />
        <SkeletonList count={3} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing}>
        {viewer && !viewer.canApply ? (
          <Banner tone="info" icon="shield" title="Admins and super admins answer applications instead of sending them." message="Everyone else's applications are in the HR section.">
            {/* The inbox needs the e-application right; admins always hold it */}
            {can(E_APPLICATION_MODULE) ? <Button title="Open E-Application Management" iconRight="arrow-right" size="sm" onPress={() => nav.go("HrApplications")} /> : null}
          </Banner>
        ) : (
          <>
            {viewer ? <ApplicationForm profile={viewer.profile} onSubmitted={submitted} /> : null}

            {error ? (
              <Banner tone="danger" message={`${error} The list below may be out of date.`}>
                <Button title="Retry" size="sm" variant="outline" onPress={retry} />
              </Banner>
            ) : null}

            <ListHeading title="My applications" pagination={pagination} busy={busy} />
            <BusyBlock busy={busy}>
              {items.length === 0 ? (
                <Card>
                  <EmptyState
                    compact
                    icon="file-text"
                    title="You have not sent any applications"
                    message="Use the form above to send your first one. Its reference number and the management's answer will show here."
                  />
                </Card>
              ) : (
                items.map((application) => <MyApplicationCard key={application._id} application={application} onOpen={openApplication} />)
              )}
            </BusyBlock>
            {pagination ? <ListPager pagination={pagination} onChange={setPage} busy={busy} /> : null}
          </>
        )}
      </Screen>

      <ApplicationDetailsSheet application={detail} visible={detailOpen} canAnswer={false} onClose={() => setDetailOpen(false)} />
    </>
  );
}
