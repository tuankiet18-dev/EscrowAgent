'use client';
import { useState } from 'react';
import {
  Camera, CheckCircle2, ChevronDown, FastForward, Gavel, HandCoins, Package, PackageCheck, Scale, ScanSearch, Truck, Undo2, XCircle, CircleSlash,
} from 'lucide-react';
import type { CarrierStatusName, Shipment } from '../../lib/api-types';
import { SHIP_TEXT, TERM_LABEL, TEXT, activeShipment, fmtLeft, fmtTime, idPhotoCopy, inspectionPhotoCopy, money, nextCarrierSteps, shownLabel } from '../../lib/client/labels';
import { ErrorLine, WaitFor } from './Common';
import { INSPECT_IMAGES_MAX, MAX_RETAKES } from '../../lib/config';
import { checkSizes } from '../../lib/client/image';
import { MONEY_FORMAT_HINT, parseVnd } from '../../lib/client/parse-vnd';
import { InspectionReadings } from './inspection-readings';
import { Badge, Button, Card, ErrorText, Field, Notice, Row, SimTag, cx, inputCls } from './ui';
import { PhotoPicker, useWorking } from './PhotoPicker';
import { AnimatedMoney } from './MoneyRail';
import type { Ctx } from './useDeal';

// ---------- Bước 4: gửi hàng ----------
const LOCKED_HINT = 'Lưu hoặc hủy mục đang ghi lý do trước khi chấm mục khác.';

export function ShipCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [pack, setPack] = useState<File[]>([]);
  const [idPhoto, setIdPhoto] = useState<File[]>([]);
  const [packing, onWorking] = useWorking();
  const [localErr, setLocalErr] = useState<string | null>(null);
  if (role !== 'seller') {
    const late = v.deadlines.ship !== null && v.clockNow > v.deadlines.ship;
    return (
      <Card title="Chờ người bán gửi hàng" icon={<Package className="size-5" />}>
        <Notice tone="info">Tiền đã được khóa. Đang chờ người bán gửi hàng{v.deadlines.ship ? ` (hạn ${fmtTime(v.deadlines.ship)})` : ''}.</Notice>
        {late
          ? <Button variant="danger" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.cancel(id, { role: 'buyer' }))}>Hủy và hoàn tiền</Button>
          : <p className="text-sm text-ink-900/60">Nếu người bán không gửi hàng đến hạn, bạn được hủy và hoàn tiền.</p>}
        <ErrorLine ctx={ctx} />
      </Card>
    );
  }
  const termKeys = v.terms.map(t => t.key);
  const idCopy = idPhotoCopy(termKeys);
  const isDevice = idCopy.label.startsWith('Ảnh mã máy');
  const send = async () => {
    setLocalErr(null);
    if (!pack.length && !idPhoto.length) {
      if (v.preset) return ctx.run((a, id) => a.ship(id, { role: 'seller', usePreset: true }));
      return setLocalErr('Cần ảnh gói hàng có mã xác thực.');
    }
    if (!pack.length) return setLocalErr('Cần ảnh gói hàng có mã xác thực.');
    const sizeError = checkSizes([...pack, ...idPhoto]);
    if (sizeError) return setLocalErr(sizeError);
    return ctx.run((a, id) => a.shipUpload(id, { image: pack[0], idImage: idPhoto[0] }));
  };
  return (
    <Card title="Gửi hàng" icon={<Package className="size-5" />}
      sub={`Viết mã đối chiếu lên giấy, đặt cạnh gói hàng rồi chụp. ${isDevice ? 'Nếu là điện thoại, chụp thêm màn Cài đặt → Giới thiệu.' : 'Nếu hàng có tem hoặc số hiệu, chụp thêm.'}`}>
      <div className="mb-4 rounded-lg bg-gradient-to-br from-brand-50 to-white p-5 text-center ring-1 ring-brand-100">
        <div className="text-xs font-medium text-ink-900/60">Mã đối chiếu của giao dịch</div>
        <div className="mt-1 font-mono text-4xl font-bold tracking-[0.3em] text-brand-700" aria-label="Mã đối chiếu">{v.secretCode}</div>
      </div>
      <div className="mb-4 grid gap-5 sm:grid-cols-2">
        <PhotoPicker label="Ảnh gói hàng có mã đối chiếu" files={pack} onChange={setPack} disabled={ctx.busy} onWorking={onWorking} />
        <PhotoPicker label={idCopy.label} hint={idCopy.hint} files={idPhoto} onChange={setIdPhoto} disabled={ctx.busy} onWorking={onWorking} />
      </div>
      {v.preset ? <p className="mb-4 text-xs text-ink-900/60">Nếu không tải ảnh mới, giao dịch sẽ dùng ảnh đã lưu.</p> : null}
      <Button variant="primary" disabled={ctx.busy || packing} onClick={send}>
        <Truck className="size-4" />{pack.length ? 'Gửi hàng kèm ảnh' : 'Gửi hàng và tạo vận đơn'}
      </Button>
      {localErr ? <ErrorText>{localErr}</ErrorText> : null}
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

export function WaitingCarrierCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const sp = v.shipments.find(s => s.leg === 'out');
  if (v.state === 'SHIPPED') {
    if (role === 'buyer') {
      const late = v.deadlines.ship !== null && v.clockNow > v.deadlines.ship;
      return (
        <Card title="Chờ lấy hàng" icon={<Package className="size-5" />}>
          <Notice tone="info">Người bán đã tạo vận đơn {sp?.waybill}. Đang chờ đơn vị vận chuyển lấy hàng. Tiền vẫn được giữ hộ.</Notice>
          {late
            ? <Button variant="danger" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.cancel(id, { role: 'buyer' }))}>Hủy và hoàn tiền</Button>
            : <p className="text-sm text-ink-900/60">Nếu đến {v.deadlines.ship ? fmtTime(v.deadlines.ship) : 'hạn giao'} hàng vẫn chưa được lấy, bạn được hủy và hoàn tiền.</p>}
          <ErrorLine ctx={ctx} />
        </Card>
      );
    }
    return <WaitFor ctx={ctx} who="carrier" text={`Vận đơn ${sp?.waybill} đang chờ đơn vị vận chuyển lấy hàng.`} />;
  }
  if (role === 'buyer') {
    const canNotReceived = v.deadlines.delivery !== null && v.clockNow >= v.deadlines.delivery;
    return (
      <Card title="Hàng đang trên đường" icon={<Truck className="size-5" />}>
        <Notice tone="info">{TEXT.inTransit}</Notice>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.receive(id, { role: 'buyer' }))}>
            <PackageCheck className="size-4" />Tôi đã nhận hàng
          </Button>
          <Button disabled={ctx.busy || !canNotReceived} onClick={() => ctx.run((a, id) => a.notReceived(id, { role: 'buyer' }))}>Chưa nhận được hàng</Button>
        </div>
        <p className="mt-3 text-sm text-ink-900/60">
          {canNotReceived
            ? 'Đã quá 3 ngày kể từ lúc lấy hàng. Nếu chưa nhận được, bấm "Chưa nhận được hàng": tiền vẫn được giữ và DealMate sẽ xem xét.'
            : `Nút "Chưa nhận được hàng" dùng được sau ${v.deadlines.delivery ? fmtTime(v.deadlines.delivery) : '3 ngày'} (còn ${fmtLeft(v.deadlines.delivery, v.clockNow)}). Tua đồng hồ bao lâu, tiền cũng không tự chuyển khi hàng đang đi.`}
        </p>
        <ErrorLine ctx={ctx} />
      </Card>
    );
  }
  return <WaitFor ctx={ctx} who="carrier" text="Hàng đang trên đường giao." />;
}

// ---------- Bảng vận chuyển mô phỏng ----------
export function CarrierPanel({ ctx }: { ctx: Ctx }) {
  const { v } = ctx;
  const sp = activeShipment(v);
  const [menu, setMenu] = useState(false);
  if (!sp) return <Card title="Không có vận đơn đang chạy" />;
  const steps = nextCarrierSteps(sp.status);
  const label: Record<string, string> = {
    picked: sp.leg === 'out' ? 'Đã lấy hàng' : 'Đã lấy hàng trả', delivering: 'Đang giao',
    delivered: sp.leg === 'out' ? 'Giao thành công' : 'Giao trả thành công',
  };
  const incidents: CarrierStatusName[] = ['failed', 'lost', 'damaged', ...(sp.leg === 'out' ? (['returned_to_sender'] as const) : [])];
  const send = (status: CarrierStatusName) => { setMenu(false); return ctx.run(a => a.carrierWebhook({ waybill: sp.waybill, status })); };
  const order = ['picked', 'delivering', 'delivered'] as const;
  const fast = async () => {
    const from = ({ created: 0, picked: 1, delivering: 2 } as Record<string, number>)[sp.status] ?? 3;
    for (const s of order.slice(from)) if (!(await send(s))) return;
  };
  return (
    <section className="rounded-lg bg-white p-5 shadow-soft ring-1 ring-cream-100 sm:p-6">
      <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <ScanSearch className="mt-0.5 size-4 shrink-0" />
        <div><b className="font-semibold">MÔ PHỎNG</b> · {TEXT.simBand.replace('MÔ PHỎNG · ', '')}</div>
      </div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Vận đơn {sp.waybill}</h2>
        <Badge tone={sp.leg === 'out' ? 'info' : 'warn'}>{sp.leg === 'out' ? 'Giao đi' : 'Trả về'}</Badge>
      </div>
      <div className="rounded-lg bg-cream-50 px-4 py-1.5 ring-1 ring-cream-100">
        <Row label="Người gửi">{sp.leg === 'out' ? 'Người bán' : 'Người mua'}</Row>
        <Row label="Người nhận">{sp.leg === 'out' ? 'Người mua' : 'Người bán'}</Row>
        <Row label="Trạng thái hiện tại"><Badge tone="info">{SHIP_TEXT[sp.status]}</Badge></Row>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {steps[0] ? <Button variant="primary" disabled={ctx.busy} onClick={() => send(steps[0])} className="px-5">{label[steps[0]]}</Button> : null}
        {steps[1] ? <Button disabled={ctx.busy} onClick={() => send(steps[1])}>{label[steps[1]]}</Button> : null}
        <Button disabled={ctx.busy} onClick={fast}><FastForward className="size-4" />Giao nhanh</Button>
        <div className="relative">
          <Button aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(m => !m)}>Sự cố <ChevronDown className="size-4" /></Button>
          {menu ? (
            <div role="menu" className="absolute left-0 top-full z-10 mt-1 w-56 rounded-lg bg-white p-1 shadow-lg ring-1 ring-cream-100">
              {incidents.map(s => (
                <button key={s} role="menuitem" type="button" onClick={() => send(s)}
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink-900/80 hover:bg-cream-100">{SHIP_TEXT[s]}</button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-ink-900/60">
        Mỗi nút gửi một trạng thái vận đơn về DealMate, giống cách đơn vị vận chuyển thật sẽ gọi.
      </p>
      <ErrorLine ctx={ctx} />
    </section>
  );
}

// ---------- Kiểm hàng ----------
export function InspectCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [failing, setFailing] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [unbox, setUnbox] = useState<File[]>([]);
  const [retaking, setRetaking] = useState<string | null>(null);
  const [retakePhoto, setRetakePhoto] = useState<File[]>([]);
  const [packing, onWorking] = useWorking();
  if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text={`Hàng đã giao. Người mua đang kiểm, còn ${fmtLeft(v.deadlines.inspection, v.clockNow)}.`} />;

  const photoCopy = inspectionPhotoCopy(v.terms.map(t => t.key));
  const results = v.results ?? [];
  const byKey = new Map(results.map(r => [r.key, r]));
  const gate = v.gate;
  const hasEvidence = results.length > 0;
  const needs = v.needsBuyer ?? [];
  const anyFail = results.some(r => r.verdict === 'fail');
  const gateOk = gate ? gate.noOpenIssue && gate.noIdMismatch : true;

  const saveFail = async () => {
    if (!note.trim()) { setLocalErr('Hãy ghi lý do trước khi lưu.'); return; }
    const ok = await ctx.run((a, id) => a.answer(id, { role: 'buyer', key: failing as never, verdict: 'fail', note }));
    if (ok) { setFailing(null); setNote(''); setLocalErr(null); }
  };

  return (
    <Card title="Kiểm hàng" icon={<ScanSearch className="size-5" />} sub={TEXT.aiNote}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-lg bg-brand-50 px-4 py-3 ring-1 ring-brand-100">
        <div>
          <div className="text-xs text-ink-900/60">Còn lại để kiểm</div>
          <div className="text-3xl font-bold tracking-tight text-brand-700">{fmtLeft(v.deadlines.inspection, v.clockNow)}</div>
        </div>
        {v.deadlines.inspection ? <div className="text-xs text-ink-900/60">Giao thành công lúc {fmtTime(v.deadlines.inspection - 86_400_000)} {!ctx.fixed && <SimTag />}</div> : null}
      </div>
      {!hasEvidence ? (
        <>
          <div className="mb-4 grid gap-5 sm:grid-cols-2">
            <PhotoPicker label={photoCopy.label} hint={`${photoCopy.hint} Tối đa ${INSPECT_IMAGES_MAX} ảnh.`.trim()} files={photos} onChange={setPhotos}
              multiple max={INSPECT_IMAGES_MAX} disabled={ctx.busy} onWorking={onWorking} />
            <PhotoPicker label={v.secretCode ? `Ảnh mở hộp có mã ${v.secretCode}` : 'Ảnh mở hộp, thấy tờ giấy mã của người bán'} hint="Món hàng cạnh tờ giấy có mã của người bán trong gói hàng." files={unbox} onChange={setUnbox} disabled={ctx.busy} onWorking={onWorking} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={ctx.busy || packing || !photos.length} onClick={() => {
              const sizeError = checkSizes([...photos, ...unbox]);
              if (sizeError) return setLocalErr(sizeError);
              setLocalErr(null);
              return ctx.run((a, id) => a.evidenceUpload(id, { images: photos, unboxImage: unbox[0] }));
            }}>Gửi ảnh kiểm hàng</Button>
            {v.preset ? <Button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.evidence(id, { role: 'buyer', usePreset: true }))}>{ctx.fixed ? 'Dùng ảnh đã lưu' : 'Dùng ảnh mẫu'}</Button> : null}
          </div>
          {localErr ? <ErrorText>{localErr}</ErrorText> : <ErrorLine ctx={ctx} />}
        </>
      ) : (
        <>
          {v.warnings.map(w => <Notice key={w} tone="warn">{w}</Notice>)}
          {ctx.fixed && <InspectionReadings v={v}/>}
          <ul className="divide-y divide-cream-100 rounded-lg ring-1 ring-cream-100">
            {v.terms.map(t => {
              const r = byKey.get(t.key);
              const verdict = r?.verdict ?? 'unknown';
              if (ctx.fixed && verdict !== 'unknown') return null;
              return (
                <li key={t.key} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0">
                      <div className="text-xs text-ink-900/60">{TERM_LABEL[t.key]} · thỏa thuận: {t.value}</div>
                      <div className="text-sm font-medium text-ink-900">
                        Ảnh cho thấy: {shownLabel(t.key, r?.shown) ?? <span className="font-normal text-ink-900/45">{t.tier === 1 ? 'chưa đọc được' : 'bạn tự xem'}</span>}
                      </div>
                    </div>
                    {verdict === 'pass' ? <Badge tone="ok"><CheckCircle2 className="size-3.5" />Đạt</Badge>
                      : verdict === 'fail' ? <Badge tone="bad"><XCircle className="size-3.5" />Không đạt</Badge> : (
                        <div className="flex gap-2">
                          {t.tier === 1 && !v.preset ? (() => {
                            const left = v.retakesLeft?.[t.key] ?? MAX_RETAKES;
                            return <Button className="px-3 py-1.5" disabled={ctx.busy || left <= 0} title={left <= 0 ? 'Đã hết lượt chụp lại, hãy tự chấm Đạt hoặc Không đạt' : undefined}
                              onClick={() => { setRetaking(retaking === t.key ? null : t.key); setRetakePhoto([]); }}>{left <= 0 ? 'Hết lượt chụp lại' : `Chụp lại (còn ${left} lần)`}</Button>;
                          })() : null}
                          {/* Đang ghi lý do cho một mục thì khóa nút của mục khác, để không đổi sang mục sau mà mất lựa chọn đầu. */}
                          <Button className="px-3 py-1.5" disabled={ctx.busy || (failing !== null && failing !== t.key)} title={failing !== null && failing !== t.key ? LOCKED_HINT : undefined} onClick={() => ctx.run((a, id) => a.answer(id, { role: 'buyer', key: t.key, verdict: 'pass' }))}>Đạt</Button>
                          <Button className="px-3 py-1.5" disabled={ctx.busy || (failing !== null && failing !== t.key)} title={failing !== null && failing !== t.key ? LOCKED_HINT : undefined} onClick={() => { setFailing(t.key); setNote(''); setLocalErr(null); }}>Không đạt</Button>
                        </div>
                      )}
                  </div>
                  {r?.note ? <div className="mt-1 text-xs text-ink-900/60">Ghi chú: {r.note}</div> : null}
                  {retaking === t.key ? (
                    <div className="mt-3 rounded-lg bg-cream-50 p-3 ring-1 ring-cream-100">
                      <PhotoPicker label={`Chụp lại ảnh cho mục ${TERM_LABEL[t.key]}`} hint="Chụp rõ chữ hoặc số cần đọc, đủ sáng, không bị lóa." files={retakePhoto} onChange={setRetakePhoto} disabled={ctx.busy} onWorking={onWorking} />
                      <div className="mt-3 flex gap-2">
                        <Button variant="primary" disabled={ctx.busy || packing || !retakePhoto.length}
                          onClick={async () => { const ok = await ctx.run((a, id) => a.evidenceRetake(id, { key: t.key, image: retakePhoto[0] })); if (ok) { setRetaking(null); setRetakePhoto([]); } }}>Gửi ảnh chụp lại</Button>
                        <Button variant="ghost" onClick={() => { setRetaking(null); setRetakePhoto([]); }}>Hủy</Button>
                      </div>
                    </div>
                  ) : null}
                  {failing === t.key ? (
                    <div className="mt-3 rounded-lg bg-rose-50 p-4 ring-1 ring-rose-100">
                      <p className="mb-2 text-xs text-ink-900/60">Ghi lý do rồi bấm Lưu, hoặc Hủy để chọn lại. {LOCKED_HINT}</p>
                      <Field label={`Lý do "Không đạt" cho ${TERM_LABEL[t.key]} (bắt buộc)`} htmlFor="note">
                        <textarea id="note" autoFocus value={note} onChange={e => { setNote(e.target.value); setLocalErr(null); }} className={cx(inputCls, 'min-h-20')} />
                      </Field>
                      {localErr ? <ErrorText>{localErr}</ErrorText> : null}
                      <div className="mt-3 flex gap-2">
                        <Button variant="primary" disabled={ctx.busy} onClick={saveFail}>Lưu</Button>
                        <Button variant="ghost" onClick={() => setFailing(null)}>Hủy</Button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {gate ? (
        <div className="mt-5 rounded-lg bg-cream-50 p-4 ring-1 ring-cream-100">
          <div className="text-sm font-semibold text-ink-900">Sau 24 giờ, tiền tự chuyển cho người bán nếu</div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {[
              [true, 'Hàng đã giao'], [true, 'Chưa có khiếu nại'],
              [gate.noOpenIssue, 'Mọi mục đều đạt'], [gate.noIdMismatch, 'Mã nhận diện khớp với lúc gửi'],
            ].map(([ok, text]) => (
              <li key={String(text)} className={cx('flex items-center gap-2', ok ? 'text-emerald-700' : 'text-rose-700')}>
                {ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}{String(text)}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-900/60">
            {gateOk || !hasEvidence ? 'Đủ các điều kiện trên: tiền chuyển cho người bán.'
              : anyFail || !gate!.noIdMismatch ? 'Còn mục chưa đạt: tiền vẫn được giữ và DealMate sẽ xem xét.'
              : 'Còn mục cần bạn xác nhận: tiền vẫn được giữ cho đến khi bạn chấm xong.'}
          </p>
        </div>
      ) : null}
      {hasEvidence && needs.length === 0 ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {anyFail ? (
            <>
              <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.inspect(id, { role: 'buyer', buyerAccepts: false }))}>Báo hàng không đúng</Button>
              <Button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.inspect(id, { role: 'buyer', buyerAccepts: true }))}>Vẫn nhận hàng, chuyển tiền cho người bán</Button>
            </>
          ) : (
            <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.inspect(id, { role: 'buyer', buyerAccepts: false }))}>Chấp nhận, chuyển tiền cho người bán</Button>
          )}
        </div>
      ) : null}
      {hasEvidence ? <ErrorLine ctx={ctx} /> : null}
    </Card>
  );
}

// ---------- Tranh chấp, giảm giá, trả hàng ----------
export function DisputeCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [amount, setAmount] = useState('');
  const [amountErr, setAmountErr] = useState<string | null>(null);
  if (role !== 'seller') return <WaitFor ctx={ctx} who="seller" text={`Bạn đã báo hàng không đúng. Người bán có 24 giờ để phản hồi (còn ${fmtLeft(v.deadlines.dispute, v.clockNow)}). Tiền vẫn được giữ.`} />;
  const failed = v.terms.filter(t => t.result === 'fail');
  return (
    <Card title="Người mua báo hàng không đúng" icon={<Scale className="size-5" />}
      sub={`Còn ${fmtLeft(v.deadlines.dispute, v.clockNow)} để phản hồi. Nếu không phản hồi, bạn phải nhận lại hàng và hoàn tiền cho người mua.`}>
      {failed.length ? <Notice tone="bad">Chưa đạt: {failed.map(t => `${TERM_LABEL[t.key]} (thỏa thuận ${t.value}, ảnh cho thấy ${t.shown ?? '–'})`).join('; ')}.</Notice> : null}
      <div className="mb-5 flex flex-wrap gap-2">
        <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.respond(id, { role: 'seller', kind: 'refund' }))}><Undo2 className="size-4" />Nhận lại hàng và hoàn tiền</Button>
        <Button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.respond(id, { role: 'seller', kind: 'contest' }))}>Tôi không đồng ý, nhờ DealMate xem</Button>
      </div>
      <div className="rounded-lg bg-cream-50 p-4 ring-1 ring-cream-100">
        <Field label="Hoặc đề nghị giảm giá (người mua giữ hàng, cần người mua đồng ý)" htmlFor="disc">
          <div className="flex gap-2">
            <input id="disc" inputMode="numeric" placeholder="2.000.000" value={amount} onChange={e => { setAmount(e.target.value); setAmountErr(null); }} className={cx(inputCls, 'max-w-48')} />
            <Button disabled={ctx.busy} onClick={() => {
              const value = parseVnd(amount);
              if (value === null) { setAmountErr(MONEY_FORMAT_HINT); return; }
              void ctx.run((a, id) => a.respond(id, { role: 'seller', kind: 'discount', amount: value }));
            }}>Gửi đề nghị</Button>
          </div>
          {amountErr ? <ErrorText>{amountErr}</ErrorText> : null}
        </Field>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

export function DiscountCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const offer = v.discountOffer ?? 0;
  if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text={`Đã gửi đề nghị trả lại ${money(offer)}. Chờ người mua trả lời (còn ${fmtLeft(v.deadlines.offer, v.clockNow)}).`} />;
  return (
    <Card title="Đề nghị giảm giá" icon={<HandCoins className="size-5" />}>
      <Notice tone="info">Người bán đề nghị trả lại <b>{money(offer)}</b> và bạn giữ hàng. Nếu bạn không trả lời trong 24 giờ, đề nghị được coi là chấp nhận.</Notice>
      <div className="mb-4 rounded-lg bg-cream-50 px-4 py-1.5 ring-1 ring-cream-100">
        <Row label="Bạn nhận lại"><span className="font-bold text-emerald-700">{money(offer)}</span></Row>
        <Row label="Người bán nhận">{money((v.price ?? 0) - offer)}</Row>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.discountAnswer(id, { role: 'buyer', accept: true }))}>Đồng ý, giữ hàng</Button>
        <Button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.discountAnswer(id, { role: 'buyer', accept: false }))}>Từ chối</Button>
      </div>
      <p className="mt-3 text-xs text-ink-900/60">Còn {fmtLeft(v.deadlines.offer, v.clockNow)}.</p>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

export function ReturningCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  if (v.state === 'RETURNING') {
    if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text={`Đang chờ người mua gửi trả hàng (còn ${fmtLeft(v.deadlines.return, v.clockNow)}). Tiền vẫn được giữ.`} />;
    return (
      <Card title="Trả hàng để được hoàn tiền" icon={<Undo2 className="size-5" />}>
        <Notice tone="info">{TEXT.returnWait}</Notice>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.returnShip(id, { role: 'buyer' }))}>Tạo vận đơn trả</Button>
          <span className="text-sm text-ink-900/60">Còn {fmtLeft(v.deadlines.return, v.clockNow)}</span>
        </div>
        <ErrorLine ctx={ctx} />
      </Card>
    );
  }
  const returns = v.shipments.filter(s => s.leg === 'return');
  const sp: Shipment | undefined = returns.find(s => ['created', 'picked', 'delivering'].includes(s.status)) ?? returns[returns.length - 1];
  if (role === 'buyer') {
    return (
      <Card title={v.state === 'RETURN_SHIPPED' ? 'Chờ lấy hàng trả' : 'Hàng trả đang trên đường'} icon={<Truck className="size-5" />}>
        <Notice tone="info">
          {v.state === 'RETURN_SHIPPED'
            ? `Đã tạo vận đơn trả ${sp?.waybill}. Hãy giao hàng cho đơn vị vận chuyển trước ${v.deadlines.return ? fmtTime(v.deadlines.return) : 'hạn'}.`
            : 'Hàng trả đang trên đường về người bán. Không có hẹn giờ nào chạy khi hàng đang đi.'}
        </Notice>
      </Card>
    );
  }
  return <WaitFor ctx={ctx} who="carrier" text={`Vận đơn trả ${sp?.waybill} ${v.state === 'RETURN_SHIPPED' ? 'đang chờ lấy hàng' : 'đang trên đường'}.`} />;
}

export function ReturnDeliveredCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [damaged, setDamaged] = useState<boolean | null>(null);
  const [matchChoice, setMatchChoice] = useState<boolean | null>(null);
  const [retPhoto, setRetPhoto] = useState<File[]>([]);
  const [packing, onWorking] = useWorking();
  const [note, setNote] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);
  if (role !== 'seller') return <WaitFor ctx={ctx} who="seller" text={`Hàng trả đã tới người bán. Người bán có ${fmtLeft(v.deadlines.returnReceive, v.clockNow)} để xác nhận; quá hạn thì hoàn tiền cho người mua.`} />;
  const id = v.idCheck ?? null; // máy chủ không gửi trường này khi chưa đọc ảnh: coi là null
  const match = id === 'match' ? true : id === 'mismatch' ? false : matchChoice;
  const bad = match === false || damaged === true;
  const confirm = async () => {
    if (id === null) { setLocalErr('Hãy tải ảnh mã định danh của hàng nhận lại.'); return; }
    if (match === null) { setLocalErr('Hãy chọn đúng hay không đúng hàng đã gửi.'); return; }
    if (damaged === null) { setLocalErr('Hãy chọn tình trạng hàng.'); return; }
    if (bad && !note.trim()) { setLocalErr('Hãy ghi chú điều chưa khớp.'); return; }
    setLocalErr(null);
    await ctx.run((a, dealId) => a.returnReceive(dealId, { role: 'seller', match, damaged, note: note.trim() || undefined }));
  };
  const radio = 'inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-sm ring-1 ring-ink-900/25 has-[:checked]:bg-brand-50 has-[:checked]:ring-brand-600';
  return (
    <Card title="Nhận lại hàng trả" icon={<PackageCheck className="size-5" />} sub={`Còn ${fmtLeft(v.deadlines.returnReceive, v.clockNow)}. Không xác nhận: hệ thống hoàn tiền cho người mua.`}>
      <div className="mb-5">
        <div className="mb-2 text-sm font-semibold text-ink-900">1. Mã định danh</div>
        {id === null ? (
          <div className="space-y-3">
            <PhotoPicker label="Ảnh mã máy của hàng nhận lại" files={retPhoto} onChange={setRetPhoto} disabled={ctx.busy} onWorking={onWorking} />
            <div className="flex flex-wrap gap-2">
              <Button disabled={ctx.busy || packing || !retPhoto.length} onClick={() => ctx.run((a, dealId) => a.returnReceiveUpload(dealId, { image: retPhoto[0] }))}>Gửi ảnh kiểm hàng</Button>
              {v.preset ? <Button disabled={ctx.busy} onClick={() => ctx.run((a, dealId) => a.returnReceive(dealId, { role: 'seller', usePreset: true }))}><Camera className="size-4" />{ctx.fixed ? 'Đọc mã từ ảnh đã lưu' : 'Dùng ảnh mẫu (đọc mã định danh)'}</Button> : null}
            </div>
          </div>
        )
          : id === 'match' ? <Badge tone="ok"><CheckCircle2 className="size-3.5" />Đúng mã định danh</Badge>
          : id === 'mismatch' ? <Badge tone="bad"><CircleSlash className="size-3.5" />Mã nhận diện không khớp với thông tin lúc gửi</Badge>
          : (
            <div className="flex flex-wrap gap-2">
              <label className={radio}><input type="radio" name="m" onChange={() => setMatchChoice(true)} />Đúng hàng tôi đã gửi</label>
              <label className={radio}><input type="radio" name="m" onChange={() => setMatchChoice(false)} />Không đúng hàng tôi đã gửi</label>
            </div>
          )}
      </div>
      <div className="mb-4">
        <div className="mb-2 text-sm font-semibold text-ink-900">2. Tình trạng hàng</div>
        <div className="flex flex-wrap gap-2">
          <label className={radio}><input type="radio" name="dmg" onChange={() => setDamaged(false)} />Đúng như lúc gửi</label>
          <label className={radio}><input type="radio" name="dmg" onChange={() => setDamaged(true)} />Có hư hỏng thêm</label>
        </div>
      </div>
      {bad ? <Field label="Ghi chú (bắt buộc)" htmlFor="rnote"><textarea id="rnote" value={note} onChange={e => setNote(e.target.value)} className={cx(inputCls, 'min-h-20')} /></Field> : null}
      {localErr ? <ErrorText>{localErr}</ErrorText> : null}
      <div className="mt-4"><Button variant="primary" disabled={ctx.busy} onClick={confirm}>Xác nhận</Button></div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

export function ArbiterCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [reason, setReason] = useState('');
  const [split, setSplit] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);
  if (role !== 'arbiter') return <WaitFor ctx={ctx} who="arbiter" text="DealMate đang xem xét. Tiền vẫn được giữ, chưa chuyển cho ai." />;
  const decide = async (outcome: 'release' | 'refund' | { split: number }) => {
    if (!reason.trim()) { setLocalErr('Hãy ghi lý do quyết định.'); return; }
    setLocalErr(null);
    await ctx.run((a, id) => a.decide(id, { role: 'arbiter', reason, outcome }));
  };
  const hint = v.goodsWith === 'buyer' ? 'Hàng đang ở người mua. Chọn hoàn tiền thì người mua phải trả hàng trước.'
    : v.goodsWith === 'seller' ? 'Hàng đang ở người bán. Chọn hoàn tiền thì hoàn ngay.' : 'Hàng đang ở đơn vị vận chuyển. Chọn hoàn tiền thì hoàn ngay.';
  return (
    <Card title="Hồ sơ để DealMate xem xét" icon={<Gavel className="size-5" />} sub="AI tóm tắt trung lập, không đề xuất ai thắng. Dòng thời gian và vận đơn ở cột bên.">
      {v.disputeSummary ? (
        <div className="mb-4 rounded-lg bg-cream-50 p-4 ring-1 ring-cream-100">
          <h3 className="text-sm font-semibold text-ink-900">Tóm tắt trung lập</h3>
          <p className="mt-1 text-[15px] leading-relaxed text-ink-900/80">{v.disputeSummary}</p>
          <p className="mt-2 text-xs text-ink-900/55">AI viết để bạn đọc nhanh, không đề xuất bên nào đúng. Quyết định là của nhân viên DealMate.</p>
        </div>
      ) : null}
      <div className="mb-4 overflow-hidden rounded-lg ring-1 ring-cream-100">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream-50 text-ink-900/60"><tr><th className="px-3 py-2 font-medium">Mục</th><th className="px-3 py-2 font-medium">Thỏa thuận</th><th className="px-3 py-2 font-medium">Ảnh cho thấy</th><th className="px-3 py-2 font-medium">Kết quả</th></tr></thead>
          <tbody className="divide-y divide-cream-100">
            {v.terms.map(t => (
              <tr key={t.key}>
                <td className="px-3 py-2 text-ink-900">{TERM_LABEL[t.key]}</td>
                <td className="px-3 py-2 text-ink-900/80">{t.value}</td>
                <td className="px-3 py-2 text-ink-900/80">{shownLabel(t.key, t.shown) ?? 'chưa đọc được'}</td>
                <td className={cx('px-3 py-2 font-semibold', t.result === 'fail' ? 'text-coral-600' : t.result === 'pass' ? 'text-vault-600' : 'text-ink-900/60')}>{t.result === 'fail' ? 'Không đạt' : t.result === 'pass' ? 'Đạt' : 'Chưa rõ'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {v.warnings.map(w => <Notice key={w} tone="warn">{w}</Notice>)}
      <Notice tone="info">{hint}</Notice>
      <Field label="Lý do quyết định (bắt buộc, hiện cho cả hai bên)" htmlFor="reason">
        <textarea id="reason" value={reason} onChange={e => { setReason(e.target.value); setLocalErr(null); }} className={cx(inputCls, 'min-h-24')} />
      </Field>
      <div className="mt-3">
        <input aria-label="Số tiền trả lại người mua khi chia" inputMode="numeric" placeholder="Số tiền trả lại người mua khi chia" value={split}
          onChange={e => { setSplit(e.target.value); setLocalErr(null); }} className={cx(inputCls, 'max-w-72')} />
      </div>
      {localErr ? <ErrorText>{localErr}</ErrorText> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" disabled={ctx.busy} onClick={() => decide('refund')}>Hoàn tiền</Button>
        <Button disabled={ctx.busy} onClick={() => decide('release')}>Chuyển tiền cho người bán</Button>
        <Button disabled={ctx.busy} onClick={() => {
          const amount = parseVnd(split);
          if (amount === null) { setLocalErr(MONEY_FORMAT_HINT); return; }
          void decide({ split: amount });
        }}>Chia</Button>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

// ---------- Kết quả ----------
const RESULT = {
  RELEASED: { title: 'Người bán đã nhận tiền', tone: 'text-emerald-600 bg-emerald-50', icon: CheckCircle2, stamp: 'ĐÃ CHUYỂN TIỀN', stampTone: 'border-vault-500 text-vault-600' },
  REFUNDED: { title: 'Người mua đã được hoàn tiền', tone: 'text-brand-600 bg-brand-50', icon: Undo2, stamp: 'ĐÃ HOÀN TIỀN', stampTone: 'border-brand-600 text-brand-600' },
  PARTIAL_RELEASE: { title: 'Đã chia tiền theo thỏa thuận', tone: 'text-emerald-600 bg-emerald-50', icon: Scale, stamp: 'ĐÃ CHIA TIỀN', stampTone: 'border-vault-500 text-vault-600' },
  CANCELLED: { title: 'Giao dịch đã hủy', tone: 'text-ink-900/70 bg-cream-100', icon: CircleSlash, stamp: 'ĐÃ HỦY', stampTone: 'border-coral-500 text-coral-600' },
} as const;

export function ResultCard({ ctx, onNew }: { ctx: Ctx; onNew(): void }) {
  const { v } = ctx;
  const r = RESULT[v.state as keyof typeof RESULT] ?? RESULT.CANCELLED;
  const last = [...v.events].reverse().find(e => e.type === 'ARBITER_DECIDE');
  const auto = v.events[v.events.length - 1]?.type === 'TICK';
  return (
    <Card>
      <div className="relative flex flex-col items-center gap-3 py-4 text-center">
        <span className={cx('anim-pop grid size-16 place-items-center rounded-full', r.tone)}><r.icon className="size-8" /></span>
        <h2 className="big-result text-2xl font-bold tracking-tight">{r.title}</h2>
        <div aria-hidden className="anim-stamp anim-shake pointer-events-none absolute -right-1 top-2 hidden select-none sm:block">
          <span className={cx('block rounded-lg border-[3px] bg-white/70 px-3 py-1 font-mono text-sm font-bold tracking-widest', r.stampTone)}>{r.stamp}</span>
        </div>
      </div>
      {v.state === 'CANCELLED' ? <Notice tone="info">{v.confirmed.buyer && v.confirmed.seller ? 'Giao dịch đã hủy.' : TEXT.declined}</Notice> : null}
      {last?.note ? <Notice tone="ok">DealMate: {last.note}</Notice> : null}
      {auto ? <Notice tone="info">Hết hạn nên DealMate đã tự xử lý theo quy định.</Notice> : null}
      <div className="grid grid-cols-2 gap-2">
        {[['Ví của bạn', v.balances[v.viewerRole === 'seller' ? 'seller' : 'buyer'], ''], ['Đang giữ hộ', v.balances.escrow, 'ring-brand-100 bg-brand-50']].map(([l, n, c]) => (
          <div key={String(l)} className={cx('rounded-lg bg-cream-50 px-3 py-3 ring-1 ring-cream-100', c as string)}>
            <div className="text-xs text-ink-900/60">{l}</div>
            <div className="text-sm font-bold text-ink-900 sm:text-base"><AnimatedMoney value={(n as number | null) ?? 0} /></div>
          </div>
        ))}
      </div>
      <div className="mt-5"><Button variant="primary" onClick={onNew}>Giao dịch mới</Button></div>
    </Card>
  );
}
