import { useEffect, useState, type FormEvent } from 'react';
import { localName, unitLabel } from '../../lib/names';
import { Button } from '../../components/ui/button';
import { Modal } from '../../components/Modal';
import { BarcodeField } from '../../components/BarcodeScanner';
import { AmountField, TextField, fieldOk } from '../../components/Fields';
import { SkuFormatForm, useCanSetSkuFormat, useSkuFormat } from '../../components/SkuFormat';
import { UnitSelect } from '../../components/UnitSelect';
import { FIELD_MAX, hasPermission, type VatSettings } from '@erp/shared';
import { api } from '../../lib/api';
import { parseAmount } from '../../lib/numbers';
import { demoMode } from '../../lib/demo';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import type { DemoItem, DemoWarehouse } from '../../lib/demoInventory';
import { tr, trf } from '../../lib/i18n';
import { GroupSelect, leafGroupCount, useItemGroups, type CodeRule } from './ItemGroups';
import { Link } from '../../lib/router';

/** The plain reason an item needs a group (Ben, 30 Nov 2026). The API says the same (inventory/items.ts). */
const GROUP_NEEDED = 'Choose an item group: this company gives item codes by group.';

export function AddItemModal({ warehouses, onClose, onDone }: { warehouses: DemoWarehouse[]; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ sku: '', name: '', nameAr: '', uom: 'piece', openingQty: '0', warehouseId: warehouses[0]?.id ?? '', cost: '', barcode: '' });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  // Batch tracking where people look for it (task-first Inventory, 10 Nov 2026): the same call as Batches and expiry, after the item exists.
  const session = useSession();
  const canTrack = !demoMode && hasPermission(session.permissions, 'inventory.batches.manage');
  const [tracks, setTracks] = useState(false);
  const [trackFailed, setTrackFailed] = useState(false);

  // The company's code format (sql/075): the next free code is filled in and stays editable. With no format yet, an owner or admin is asked once.
  const sku = useSkuFormat();
  const canSetFormat = useCanSetSkuFormat();
  const [skipFormat, setSkipFormat] = useState(false);
  const [touchedSku, setTouchedSku] = useState(false);
  useEffect(() => {
    if (sku.info?.next && !touchedSku) setForm((f) => ({ ...f, sku: sku.info?.next ?? f.sku }));
  }, [sku.info?.next, touchedSku]);

  // Item groups (sql/095): optional, required under the group code rule, where the next code comes from the chosen group (10-03-007).
  const groups = useItemGroups();
  const [groupId, setGroupId] = useState('');
  const codeRule = useLoad(() => (demoMode ? Promise.resolve(null) : api<CodeRule>('/v1/inventory/item-code-rule').catch(() => null)));
  const byGroup = codeRule.data?.rule === 'group';
  useEffect(() => {
    if (!byGroup || touchedSku) return;
    if (!groupId) return setForm((f) => ({ ...f, sku: '' }));
    let live = true;
    api<CodeRule>(`/v1/inventory/item-code-rule?groupId=${groupId}`)
      .then((r) => live && r.next && setForm((f) => ({ ...f, sku: r.next ?? f.sku })))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [byGroup, groupId, touchedSku]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    // Typed the way people type ("1,500", Arabic digits): a cost or opening stock that is not a number of 0 or more is refused, not saved
    // as "no cost" or 0 without a word (input and speed audit, 25 Nov 2026).
    const qty = form.openingQty.trim() === '' ? 0 : parseAmount(form.openingQty);
    const cost = form.cost.trim() === '' ? null : parseAmount(form.cost);
    if (byGroup && !groupId) {
      setError(tr(GROUP_NEEDED));
      return;
    }
    if (!Number.isFinite(qty) || qty < 0 || (cost !== null && (!Number.isFinite(cost) || cost < 0))) {
      setError(tr('Enter a number of 0 or more.'));
      return;
    }
    let made: { id: string };
    try {
      made = await api<{ id: string }>('/v1/inventory/items', { method: 'POST', body: JSON.stringify({ sku: form.sku, groupId: groupId || null, name: form.name, nameAr: form.nameAr, uom: form.uom, warehouseId: form.warehouseId, openingQty: qty, unitCostMinor: cost === null ? null : Math.round(cost * 100), ...(form.barcode.trim() ? { barcode: form.barcode.trim() } : {}) }) });
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    if (canTrack && tracks) {
      try {
        await api(`/v1/inventory/items/${made.id}/batching`, { method: 'POST', body: JSON.stringify({ tracks: true, conditionId: '' }) });
      } catch (err) {
        // The item exists now: do not let the person add it twice. They can switch batches on from the item page.
        setTrackFailed(true);
        setError(trf('The item was added, but batch tracking could not be switched on: {reason}. Switch it on from the item page.', { reason: (err as Error).message }));
        return;
      }
    }
    onDone();
  }

  return (
    <Modal title={tr('Add item')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        {sku.info && !sku.info.format && canSetFormat && !skipFormat && !byGroup ? (
          <SkuFormatForm initial={null} onSaved={(info) => sku.setInfo(info)} onCancel={() => setSkipFormat(true)} />
        ) : null}
        {groups.data?.length || byGroup ? (
          <label>
            {byGroup ? tr('Item group (required)') : tr('Item group')}
            <GroupSelect leafOnly required={byGroup} groups={groups.data ?? []} value={groupId} separator={codeRule.data?.separator} emptyLabel={byGroup ? tr('Choose a group') : tr('No group')} onChange={setGroupId} />
            {/* Ben's live test, 30 Nov 2026: a new code and cost 10 failed with "an item group is required under the group code rule". */}
            {byGroup && !groupId && leafGroupCount(groups.data ?? []) > 0 ? <span className="field-error">{tr(GROUP_NEEDED)}</span> : null}
            {byGroup && groups.data && leafGroupCount(groups.data) === 0 ? (
              <span className="field-error" role="alert">
                {tr('This company gives item codes by group, and it has no item group yet.')} <Link to="/inventory/item-groups">{tr('Add an item group')}</Link>
              </span>
            ) : null}
            {byGroup && groupId ? <span className="hint muted">{tr('The code is built from the group. Items keep their code if they move later.')}</span> : null}
          </label>
        ) : null}
        <div className="form-row">
          <label>SKU<input required={!byGroup} value={form.sku} onChange={(e) => { setTouchedSku(true); set('sku')(e); }} /></label>
          <label>{tr('Unit')}<UnitSelect label={tr('Unit')} value={form.uom} onChange={(uom) => setForm((f) => ({ ...f, uom }))} /></label>
        </div>
        <TextField label={tr('Name')} required max={FIELD_MAX.name} value={form.name} onChange={(name) => setForm((f) => ({ ...f, name }))} />
        <TextField label={tr('Name in Arabic (optional)')} dir="rtl" max={FIELD_MAX.name} value={form.nameAr} onChange={(nameAr) => setForm((f) => ({ ...f, nameAr }))} />
        {demoMode ? null : <BarcodeField value={form.barcode} onChange={(barcode) => setForm((f) => ({ ...f, barcode }))} />}
        <div className="form-row">
          <AmountField label={tr('Opening stock (optional)')} decimals={3} value={form.openingQty} onChange={(openingQty) => setForm((f) => ({ ...f, openingQty }))} />
          {/* sql/046: opening stock is a receipt, so it carries a unit cost (required once accounting is on). */}
          <AmountField label={tr('Unit cost (needed with accounting)')} placeholder="0.00" value={form.cost} onChange={(cost) => setForm((f) => ({ ...f, cost }))} />
          <label>
            {tr('Warehouse')}
            <select value={form.warehouseId} onChange={set('warehouseId')}>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{localName(w)}</option>)}
            </select>
          </label>
        </div>
        {canTrack && (
          <label className="option-switch">
            <input type="checkbox" checked={tracks} disabled={trackFailed} onChange={(e) => setTracks(e.target.checked)} />
            <span>{tr('Track batches and expiry dates')}</span>
          </label>
        )}
        {canTrack && <p className="muted small">{tr('Switch this on for items that expire. You then enter the batch number and the expiry date under Receive goods, Batch. Opening stock goes into an UNBATCHED lot that is issued last.')}</p>}
        <p className="muted small">{tr('The item is added as soon as you press Add item. Opening stock, if any, goes into the warehouse straight away.')}</p>
        {error && <p className="error">{error}</p>}
        <div className="form-actions">{trackFailed ? <Button type="button" onClick={onDone}>{tr('Close')}</Button> : <Button type="submit" disabled={(byGroup && !groupId) || !fieldOk.amount(form.openingQty, { decimals: 3 }) || !fieldOk.amount(form.cost)}>{tr('Add item')}</Button>}</div>
      </form>
    </Modal>
  );
}

// Decision D4 (sql/062): fix an item's name later. The SKU and unit stay (documents and quantities depend on them); the old and new
// names are kept in the history.
export function EditItemModal({ item, onClose, onDone }: { item: DemoItem; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ name: item.name, nameAr: item.nameAr ?? '' });
  // The item's own VAT rate (sql/092): only shown when the company has VAT rates; empty = the company default.
  const vat = useLoad(() => (demoMode ? Promise.resolve(null) : api<VatSettings>('/v1/core/org/vat').catch(() => null)));
  const [rateId, setRateId] = useState(item.vatRateId ?? '');
  // The item's group (sql/095). Moving it keeps its code.
  const groups = useItemGroups();
  const [groupId, setGroupId] = useState(item.groupId ?? '');
  // The item's barcode (sql/108), sent only when it changed, so editing an item works before that database update.
  const [barcode, setBarcode] = useState(item.barcode ?? '');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (barcode.trim() !== (item.barcode ?? '')) await api(`/v1/inventory/items/${item.id}/barcode`, { method: 'PUT', body: JSON.stringify({ barcode: barcode.trim() || null }) });
      await api(`/v1/inventory/items/${item.id}`, { method: 'PUT', body: JSON.stringify(form) });
      if (rateId !== (item.vatRateId ?? '')) await api(`/v1/inventory/items/${item.id}/vat-rate`, { method: 'PUT', body: JSON.stringify({ rateId: rateId || null }) });
      if (groupId !== (item.groupId ?? '')) await api(`/v1/inventory/items/${item.id}/group`, { method: 'PUT', body: JSON.stringify({ groupId: groupId || null }) });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal title={trf('Edit {name}', { name: item.name })} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="muted">
          {tr('The SKU and unit stay the same, because documents and quantities depend on them. Every change is kept in the history.')}{' '}
          <code>{item.sku}</code> · {unitLabel(item.uom)}
        </p>
        <TextField label={tr('Name')} required max={FIELD_MAX.name} value={form.name} onChange={(name) => setForm((f) => ({ ...f, name }))} />
        <TextField label={tr('Name in Arabic (optional)')} dir="rtl" max={FIELD_MAX.name} value={form.nameAr} onChange={(nameAr) => setForm((f) => ({ ...f, nameAr }))} />
        {demoMode ? null : <BarcodeField value={barcode} onChange={setBarcode} />}
        {groups.data?.length ? (
          <label>
            {tr('Item group')}
            <GroupSelect leafOnly groups={groups.data} value={groupId} emptyLabel={tr('No group')} onChange={setGroupId} />
            <span className="hint muted">{tr('Moving an item to another group keeps its code.')}</span>
          </label>
        ) : null}
        {vat.data?.rates.length ? (
          <label>
            {tr('VAT rate')}
            <select value={rateId} onChange={(e) => setRateId(e.target.value)}>
              <option value="">{tr('Company default')}</option>
              {vat.data.rates.map((r) => <option key={r.id} value={r.id}>{r.label} ({r.rate}%)</option>)}
            </select>
            <span className="hint muted">{tr('Used on new invoices and bills for this item. Documents already issued keep their rate.')}</span>
          </label>
        ) : null}
        {error && <p className="error">{error}</p>}
        <div className="form-actions"><Button type="submit">{tr('Save changes')}</Button></div>
      </form>
    </Modal>
  );
}

export function AddWarehouseModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  // No Arabic name asked (Ben, 10 Nov 2026 walkthrough); the column stays in the database.
  const [form, setForm] = useState({ code: '', name: '', nameAr: '' });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api('/v1/inventory/warehouses', { method: 'POST', body: JSON.stringify(form) });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal title={tr('Add warehouse')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="muted small">{tr('A warehouse is any place you keep stock: a store room, a cold room, a shelf area. Items are received into one.')}</p>
        <div className="form-row">
          <label>{tr('Short code')}<input required maxLength={32} placeholder="MAIN" value={form.code} onChange={set('code')} /></label>
          <TextField label={tr('Name')} required max={FIELD_MAX.name} placeholder={tr('Main warehouse')} value={form.name} onChange={(name) => setForm((f) => ({ ...f, name }))} />
        </div>
        <TextField label={tr('Name in Arabic (optional)')} dir="rtl" max={FIELD_MAX.name} value={form.nameAr} onChange={(nameAr) => setForm((f) => ({ ...f, nameAr }))} />
        {error && <p className="error">{error}</p>}
        <div className="form-actions"><Button type="submit">{tr('Add warehouse')}</Button></div>
      </form>
    </Modal>
  );
}

/** Fix a warehouse's name or short code (sql/074). Owners and admins; stock history is unaffected. */
export function EditWarehouseModal({ warehouse, onClose, onDone }: { warehouse: { id: string; code?: string; name: string; nameAr?: string; holdArea?: boolean }; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ code: warehouse.code ?? '', name: warehouse.name, nameAr: warehouse.nameAr ?? '' });
  const [hold, setHold] = useState(warehouse.holdArea === true);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      // The Arabic name only when it changed (sql/105), so a plain rename works before that database update.
      const { nameAr, ...rest } = form;
      const body = nameAr.trim() !== (warehouse.nameAr ?? '').trim() ? { ...rest, nameAr } : rest;
      await api(`/v1/inventory/warehouses/${warehouse.id}`, { method: 'PUT', body: JSON.stringify(body) });
      // Hold area (sql/124), only when it changed
      if (hold !== (warehouse.holdArea === true)) await api(`/v1/inventory/warehouses/${warehouse.id}/hold`, { method: 'PUT', body: JSON.stringify({ hold }) });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal title={tr('Edit warehouse')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="form-row">
          <label>{tr('Short code')}<input maxLength={32} value={form.code} onChange={set('code')} /></label>
          <TextField label={tr('Name')} required max={FIELD_MAX.name} value={form.name} onChange={(name) => setForm((f) => ({ ...f, name }))} />
        </div>
        <TextField label={tr('Name in Arabic (optional)')} dir="rtl" max={FIELD_MAX.name} value={form.nameAr} onChange={(nameAr) => setForm((f) => ({ ...f, nameAr }))} />
        <label className="flex items-center gap-2"><input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} />{tr('Hold area (quarantine, returns, damaged): its stock is never sold')}</label>
        <p className="muted small">{tr('Changing the name or code does not change any stock or history.')}</p>
        {error && <p className="error">{error}</p>}
        <div className="form-actions"><Button type="submit">{tr('Save changes')}</Button></div>
      </form>
    </Modal>
  );
}

