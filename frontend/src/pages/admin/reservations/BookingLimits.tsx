import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, Input } from '../../../components';
import { bookingPolicyPath, updateBookingLimits, type BookingLimits as Limits } from '../../../api/admin/reservations';
import { reservationsText } from '../../../language/translations/admin/reservations';
import { errorCode } from '../adminHelpers';
import ContentPage, { type PageProps } from '../components/ContentPage';
import { useAdminData } from '../useAdminData';

export default function BookingLimits({ language }: PageProps) {
  const policy = useAdminData<Limits>(bookingPolicyPath);

  if (!policy.data) {
    return (
      <ContentPage
        language={language}
        back
        activePage="reservations"
        title={reservationsText[language].bookingLimits}
        loading={policy.isFirstLoad}
        error={policy.error}
        onRetry={policy.reload}
      />
    );
  }
  return <LimitsForm language={language} limits={policy.data} />;
}

function LimitsForm({ language, limits }: PageProps & { limits: Limits }) {
  const text = reservationsText[language];
  const navigate = useNavigate();
  const goBack = () => navigate('/admin/reservations');

  const [daily, setDaily] = useState(String(limits.dailyLimitPerType));
  const [weekly, setWeekly] = useState(String(limits.weeklyLimitPerType));
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  async function save() {
    if (isBusy) return;
    setIsBusy(true);
    setActionError('');
    try {
      await updateBookingLimits(Number(daily), Number(weekly));
      goBack();
    } catch (error) {
      setActionError(errorCode(error, 'network'));
      setIsBusy(false);
    }
  }

  function submitForm(event: FormEvent) {
    event.preventDefault();
    void save();
  }

  return (
    <ContentPage language={language} back activePage="reservations" title={text.bookingLimits} actionError={actionError}>
      <Card>
        <form
          onSubmit={submitForm}
        >
          <fieldset disabled={isBusy} className="admin-form d-grid gap-4">
            <div className="admin-fields">
              <Input id="limit-daily" label={text.dailyLimit} type="number" required min={1} max={10}
                value={daily} onChange={(event) => setDaily(event.target.value)} />
              <Input id="limit-weekly" label={text.weeklyLimit} type="number" required min={Number(daily) || 1} max={50}
                value={weekly} onChange={(event) => setWeekly(event.target.value)} />
            </div>
            <p className="form-text m-0">{text.limitsHint}</p>
            <div className="admin-form-actions d-flex flex-wrap gap-3">
              <Button type="submit" loading={isBusy}>{text.save}</Button>
              <Button variant="outline-secondary" onClick={goBack}>{text.cancel}</Button>
            </div>
          </fieldset>
        </form>
      </Card>
    </ContentPage>
  );
}
