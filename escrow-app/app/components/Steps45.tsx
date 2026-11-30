'use client';
import { useState } from 'react';
import type { CarrierStatusName, Shipment } from '../../lib/api-types';
import {
  SHIP_TEXT, TERM_LABEL, TEXT, activeShipment, fmtLeft, fmtTime, isFinal, money, nextCarrierSteps,
} from '../../lib/client/labels';
import { Card, ErrorLine, Notice, WaitFor } from './Common';
import type { Ctx } from './useDeal';

// ---------- Bước 4: gửi hàng ----------
export function ShipCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  if (role !== 'seller') return <WaitFor ctx={ctx} who="seller" text={`Tiền đã được khóa. Đang chờ bên bán gửi hàng${v.deadlines.ship ? ` (hạn lấy hàng ${fmtTime(v.deadlines.ship)})` : ''}.`} />;
  return (
    <Card title="Gửi hàng" sub="Viết mã lên giấy, đặt cạnh gói hàng rồi chụp. Chụp thêm màn hình Cài đặt → Giới thiệu để ghi mã định danh.">
      <div className="hint">Mã xác thực của giao dịch</div>
      <div className="code4" aria-label="Mã xác thực">{v.secretCode}</div>
      <div className="tiles2" style={{ marginTop: 12 }}>
        <div className="up done">Ảnh gói hàng · đã thấy mã {v.secretCode}</div>
        <div className="up done">Ảnh mã định danh · ảnh mẫu của kịch bản</div>
      </div>
      <p className="hint">Bản mô phỏng dùng ảnh mẫu của kịch bản. Tải ảnh thật sẽ có khi máy chủ nối AI.</p>
      <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.ship(id, { role: 'seller', usePreset: true }))}>Gửi hàng và tạo vận đơn</button>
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
        <Card title="Chờ lấy hàng">
          <Notice tone="info">Bên bán đã tạo vận đơn {sp?.waybill}. Đang chờ đơn vị vận chuyển lấy hàng. Tiền vẫn được giữ hộ.</Notice>
          {late
            ? <button className="danger" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.cancel(id, { role: 'buyer' }))}>Hủy và hoàn tiền</button>
            : <p className="hint">Nếu đến {v.deadlines.ship ? fmtTime(v.deadlines.ship) : 'hạn giao'} hàng vẫn chưa được lấy, bạn được hủy và hoàn tiền.</p>}
          <ErrorLine ctx={ctx} />
        </Card>
      );
    }
    return <WaitFor ctx={ctx} who="carrier" text={`Vận đơn ${sp?.waybill} đang chờ đơn vị vận chuyển lấy hàng.`} />;
  }
  // IN_TRANSIT
  if (role === 'buyer') {
    const canNotReceived = v.deadlines.delivery !== null && v.clockNow >= v.deadlines.delivery;
    return (
      <Card title="Hàng đang trên đường">
        <Notice tone="info">{TEXT.inTransit}</Notice>
        <div className="row">
          <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.receive(id, { role: 'buyer' }))}>Tôi đã nhận hàng</button>
          <button disabled={ctx.busy || !canNotReceived} onClick={() => ctx.run((a, id) => a.notReceived(id, { role: 'buyer' }))}>Chưa nhận được hàng</button>
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          {canNotReceived
            ? 'Đã quá 3 ngày kể từ lúc lấy hàng. Nếu chưa nhận được, bấm "Chưa nhận được hàng": tiền vẫn được giữ và người xử lý sẽ xem.'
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
    <section className="card">
      <div className="simband"><b>MÔ PHỎNG</b> · {TEXT.simBand.replace('MÔ PHỎNG · ', '')}</div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>Vận đơn {sp.waybill}</h2>
        <span className={`badge ${sp.leg === 'out' ? 'b-info' : 'b-warn'}`}>{sp.leg === 'out' ? 'Giao đi' : 'Trả về'}</span>
      </div>
      <div className="kv"><span>Người gửi</span><b>{sp.leg === 'out' ? 'Bên bán' : 'Bên mua'}</b></div>
      <div className="kv"><span>Người nhận</span><b>{sp.leg === 'out' ? 'Bên mua' : 'Bên bán'}</b></div>
      <div className="kv" style={{ marginBottom: 14 }}><span>Trạng thái hiện tại</span><b>{SHIP_TEXT[sp.status]}</b></div>
      <div className="row">
        {steps[0] ? <button className="primary" disabled={ctx.busy} onClick={() => send(steps[0])}>{label[steps[0]]}</button> : null}
        {steps[1] ? <button disabled={ctx.busy} onClick={() => send(steps[1])}>{label[steps[1]]}</button> : null}
        <button disabled={ctx.busy} onClick={fast}>Giao nhanh</button>
        <span className="menu">
          <button aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(m => !m)}>Sự cố ▾</button>
          {menu ? <span className="list" role="menu">{incidents.map(s => <button key={s} role="menuitem" onClick={() => send(s)}>{SHIP_TEXT[s]}</button>)}</span> : null}
        </span>
      </div>
      <p className="hint" style={{ margin: '14px 0 0' }}>Mỗi nút gửi một sự kiện tới <code>/api/carrier/webhook</code>, cùng điểm nhận mà webhook GHN/GHTK sẽ gọi.</p>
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
  if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text={`Hàng đã giao. Bên mua đang kiểm, còn ${fmtLeft(v.deadlines.inspection, v.clockNow)}.`} />;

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
    <Card title="Kiểm hàng" sub={TEXT.aiNote}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <div><div className="hint">Còn lại để kiểm</div><div className="count">{fmtLeft(v.deadlines.inspection, v.clockNow)}</div></div>
        {v.deadlines.inspection ? <span className="hint">Giao thành công lúc {fmtTime(v.deadlines.inspection - 86_400_000)} <span className="sim-tag">mô phỏng</span></span> : null}
      </div>
      {!hasEvidence ? (
        <>
          <div className="tiles2"><div className="up">Ảnh Cài đặt → Pin, Giới thiệu</div><div className="up">Ảnh mở hộp có mã {v.secretCode}</div></div>
          <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.evidence(id, { role: 'buyer', usePreset: true }))}>Dùng ảnh mẫu</button>
        </>
      ) : (
        <>
          {v.warnings.map(w => <Notice key={w} tone="warn">{w}</Notice>)}
          <table className="res">
            <thead><tr><th>Cam kết</th><th>Đọc được</th><th>Kết quả</th></tr></thead>
            <tbody>
              {v.terms.map(t => {
                const r = byKey.get(t.key);
                const verdict = r?.verdict ?? 'unknown';
                return (
                  <tr key={t.key}>
                    <td>{TERM_LABEL[t.key]}: {t.value}</td>
                    <td>{r?.shown ?? <span className="hint">{t.tier === 1 ? 'Không đọc được' : 'Bên mua xác nhận'}</span>}</td>
                    <td>
                      {verdict === 'pass' ? <span className="badge b-ok">Đạt</span> : verdict === 'fail' ? <span className="badge b-bad">Không đạt</span> : (
                        <div className="row">
                          <button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.answer(id, { role: 'buyer', key: t.key, verdict: 'pass' }))}>Đạt</button>
                          <button disabled={ctx.busy} onClick={() => { setFailing(t.key); setNote(''); setLocalErr(null); }}>Không đạt</button>
                        </div>
                      )}
                      {r?.note ? <div className="hint">Ghi chú: {r.note}</div> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {failing ? (
            <div style={{ marginBottom: 12 }}>
              <label className="hint" htmlFor="note">Lý do "Không đạt" cho {TERM_LABEL[failing]} (bắt buộc)</label>
              <textarea id="note" value={note} onChange={e => { setNote(e.target.value); setLocalErr(null); }} />
              {localErr ? <p className="err" role="alert">{localErr}</p> : null}
              <div className="row" style={{ marginTop: 6 }}>
                <button className="primary" disabled={ctx.busy} onClick={saveFail}>Lưu</button>
                <button className="ghost" onClick={() => setFailing(null)}>Hủy</button>
              </div>
            </div>
          ) : null}
        </>
      )}
      {gate ? (
        <div className="graybox">
          <b style={{ fontSize: 14 }}>Cổng nhả tiền khi hết 24 giờ</b>
          <ul className="gate">
            <li className="y">✓ Hàng đã được xác nhận giao</li>
            <li className="y">✓ Không có tranh chấp đang mở</li>
            <li className={gate.noOpenIssue ? 'y' : 'x'}>{gate.noOpenIssue ? '✓' : '✗'} Không còn mục chưa đạt hoặc chưa rõ</li>
            <li className={gate.noIdMismatch ? 'y' : 'x'}>{gate.noIdMismatch ? '✓' : '✗'} Mã định danh khớp lúc gửi</li>
          </ul>
          <p className="hint" style={{ margin: '6px 0 0' }}>
            {gateOk || !hasEvidence ? 'Hết giờ mà đủ 4 điều kiện: tiền chuyển cho bên bán.' : 'Hết giờ mà còn điều kiện ✗: tiền vẫn giữ, chuyển người xử lý.'}
          </p>
        </div>
      ) : null}
      {hasEvidence && needs.length === 0
        ? anyFail
          ? <div className="row">
              <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.inspect(id, { role: 'buyer', buyerAccepts: false }))}>Mở tranh chấp</button>
              <button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.inspect(id, { role: 'buyer', buyerAccepts: true }))}>Vẫn nhận hàng, nhả tiền</button>
            </div>
          : <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.inspect(id, { role: 'buyer', buyerAccepts: false }))}>Xác nhận kết quả, nhả tiền</button>
        : null}
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

// ---------- Tranh chấp, giảm giá, trả hàng ----------
export function DisputeCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [amount, setAmount] = useState('');
  if (role !== 'seller') return <WaitFor ctx={ctx} who="seller" text={`Bạn đã mở tranh chấp. Bên bán có 24 giờ để phản hồi (còn ${fmtLeft(v.deadlines.dispute, v.clockNow)}). Tiền vẫn được giữ.`} />;
  const failed = v.terms.filter(t => t.result === 'fail');
  return (
    <Card title="Bên mua mở tranh chấp" sub={`Còn ${fmtLeft(v.deadlines.dispute, v.clockNow)} để phản hồi. Không phản hồi: coi như đồng ý nhận lại hàng và hoàn tiền.`}>
      {failed.length ? <Notice tone="bad">Không đạt: {failed.map(t => `${TERM_LABEL[t.key]} (cam kết ${t.value}, đọc được ${t.shown ?? '–'})`).join('; ')}.</Notice> : null}
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.respond(id, { role: 'seller', kind: 'refund' }))}>Nhận lại hàng và hoàn tiền</button>
        <button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.respond(id, { role: 'seller', kind: 'contest' }))}>Không đồng ý, nhờ người xử lý</button>
      </div>
      <label className="hint" htmlFor="disc">Hoặc đề nghị giảm giá (bên mua giữ hàng, cần bên mua đồng ý)</label>
      <div className="row" style={{ marginTop: 6 }}>
        <input id="disc" inputMode="numeric" placeholder="2.000.000" value={amount} onChange={e => setAmount(e.target.value)} style={{ maxWidth: 180 }} />
        <button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.respond(id, { role: 'seller', kind: 'discount', amount: Number(amount.replace(/\D/g, '')) }))}>Gửi đề nghị</button>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

export function DiscountCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const offer = v.discountOffer ?? 0;
  if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text={`Đã gửi đề nghị trả lại ${money(offer)}. Chờ bên mua trả lời (còn ${fmtLeft(v.deadlines.offer, v.clockNow)}).`} />;
  return (
    <Card title="Đề nghị giảm giá">
      <Notice tone="info">Bên bán đề nghị trả lại <b>{money(offer)}</b> và bạn giữ hàng. Nếu bạn không trả lời trong 24 giờ, đề nghị được coi là chấp nhận.</Notice>
      <div className="kv"><span>Bạn nhận lại</span><b>{money(offer)}</b></div>
      <div className="kv" style={{ marginBottom: 12 }}><span>Bên bán nhận</span><b>{money((v.price ?? 0) - offer)}</b></div>
      <div className="row">
        <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.discountAnswer(id, { role: 'buyer', accept: true }))}>Đồng ý, giữ hàng</button>
        <button disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.discountAnswer(id, { role: 'buyer', accept: false }))}>Từ chối</button>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>Còn {fmtLeft(v.deadlines.offer, v.clockNow)}.</p>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

export function ReturningCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  if (v.state === 'RETURNING') {
    if (role !== 'buyer') return <WaitFor ctx={ctx} who="buyer" text={`Đang chờ bên mua gửi trả hàng (còn ${fmtLeft(v.deadlines.return, v.clockNow)}). Tiền vẫn được giữ.`} />;
    return (
      <Card title="Trả hàng để được hoàn tiền">
        <Notice tone="info">{TEXT.returnWait}</Notice>
        <div className="row">
          <button className="primary" disabled={ctx.busy} onClick={() => ctx.run((a, id) => a.returnShip(id, { role: 'buyer' }))}>Tạo vận đơn trả</button>
          <span className="hint">Còn {fmtLeft(v.deadlines.return, v.clockNow)}</span>
        </div>
        <ErrorLine ctx={ctx} />
      </Card>
    );
  }
  const sp: Shipment | undefined = v.shipments.find(s => s.leg === 'return');
  if (role === 'buyer') {
    return (
      <Card title={v.state === 'RETURN_SHIPPED' ? 'Chờ lấy hàng trả' : 'Hàng trả đang trên đường'}>
        <Notice tone="info">
          {v.state === 'RETURN_SHIPPED'
            ? `Đã tạo vận đơn trả ${sp?.waybill}. Hãy giao hàng cho đơn vị vận chuyển trước ${v.deadlines.return ? fmtTime(v.deadlines.return) : 'hạn'}.`
            : 'Hàng trả đang trên đường về bên bán. Không có hẹn giờ nào chạy khi hàng đang đi.'}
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
  const [note, setNote] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);
  if (role !== 'seller') return <WaitFor ctx={ctx} who="seller" text={`Hàng trả đã tới bên bán. Bên bán có ${fmtLeft(v.deadlines.returnReceive, v.clockNow)} để xác nhận; quá hạn thì hoàn tiền cho bên mua.`} />;
  const id = v.idCheck;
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
  return (
    <Card title="Nhận lại hàng trả" sub={`Còn ${fmtLeft(v.deadlines.returnReceive, v.clockNow)}. Không xác nhận: hệ thống hoàn tiền cho bên mua.`}>
      <b style={{ fontSize: 14 }}>1. Mã định danh</b>
      <div style={{ margin: '6px 0 12px' }}>
        {id === null ? <button disabled={ctx.busy} onClick={() => ctx.run((a, dealId) => a.returnReceive(dealId, { role: 'seller', usePreset: true }))}>Dùng ảnh mẫu (đọc mã định danh)</button>
          : id === 'match' ? <span className="badge b-ok">Đúng mã định danh</span>
          : id === 'mismatch' ? <span className="badge b-bad">Mã nhận diện không khớp với thông tin lúc gửi</span>
          : (
            <div className="choice">
              <label><input type="radio" name="m" onChange={() => setMatchChoice(true)} />Đúng hàng tôi đã gửi</label>
              <label><input type="radio" name="m" onChange={() => setMatchChoice(false)} />Không đúng hàng tôi đã gửi</label>
            </div>
          )}
      </div>
      <b style={{ fontSize: 14 }}>2. Tình trạng hàng</b>
      <div className="choice">
        <label><input type="radio" name="dmg" onChange={() => setDamaged(false)} />Đúng như lúc gửi</label>
        <label><input type="radio" name="dmg" onChange={() => setDamaged(true)} />Có hư hỏng thêm</label>
      </div>
      {bad ? <><label className="hint" htmlFor="rnote">Ghi chú (bắt buộc)</label><textarea id="rnote" value={note} onChange={e => setNote(e.target.value)} /></> : null}
      {localErr ? <p className="err" role="alert">{localErr}</p> : null}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="primary" disabled={ctx.busy} onClick={confirm}>Xác nhận</button>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

export function ArbiterCard({ ctx }: { ctx: Ctx }) {
  const { v, role } = ctx;
  const [reason, setReason] = useState('');
  const [split, setSplit] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);
  if (role !== 'arbiter') return <WaitFor ctx={ctx} who="arbiter" text="Giao dịch đang chờ người xử lý. Tiền vẫn được giữ." />;
  const decide = async (outcome: 'release' | 'refund' | { split: number }) => {
    if (!reason.trim()) { setLocalErr('Hãy ghi lý do quyết định.'); return; }
    setLocalErr(null);
    await ctx.run((a, id) => a.decide(id, { role: 'arbiter', reason, outcome }));
  };
  const hint = v.goodsWith === 'buyer' ? 'Hàng đang ở bên mua. Chọn hoàn tiền thì bên mua phải trả hàng trước.'
    : v.goodsWith === 'seller' ? 'Hàng đang ở bên bán. Chọn hoàn tiền thì hoàn ngay.' : 'Hàng đang ở đơn vị vận chuyển. Chọn hoàn tiền thì hoàn ngay.';
  return (
    <Card title="Hồ sơ cho người xử lý" sub="AI tóm tắt trung lập, không đề xuất ai thắng. Dòng thời gian và vận đơn ở cột phải.">
      <Notice tone="info">{hint}</Notice>
      <label className="hint" htmlFor="reason">Lý do quyết định (bắt buộc, hiện cho cả hai bên)</label>
      <textarea id="reason" value={reason} onChange={e => { setReason(e.target.value); setLocalErr(null); }} />
      <div className="row" style={{ marginTop: 8 }}>
        <input aria-label="Số tiền trả lại bên mua khi chia" inputMode="numeric" placeholder="Số tiền trả lại bên mua khi chia" value={split} onChange={e => setSplit(e.target.value)} style={{ maxWidth: 260 }} />
      </div>
      {localErr ? <p className="err" role="alert">{localErr}</p> : null}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="primary" disabled={ctx.busy} onClick={() => decide('refund')}>Hoàn tiền</button>
        <button disabled={ctx.busy} onClick={() => decide('release')}>Nhả tiền</button>
        <button disabled={ctx.busy} onClick={() => decide({ split: Number(split.replace(/\D/g, '')) })}>Chia</button>
      </div>
      <ErrorLine ctx={ctx} />
    </Card>
  );
}

// ---------- Kết quả ----------
export function ResultCard({ ctx, onNew }: { ctx: Ctx; onNew(): void }) {
  const { v } = ctx;
  const title = { RELEASED: 'Đã chuyển tiền cho bên bán', REFUNDED: 'Đã hoàn tiền cho bên mua', PARTIAL_RELEASE: 'Đã chia tiền theo thỏa thuận', CANCELLED: 'Giao dịch đã hủy' }[v.state as 'RELEASED'] ?? 'Kết thúc';
  const last = [...v.events].reverse().find(e => e.type === 'ARBITER_DECIDE');
  const auto = v.events[v.events.length - 1]?.type === 'TICK';
  return (
    <Card title="Kết quả">
      <div className="big-result">{title}</div>
      {v.state === 'CANCELLED' ? <Notice tone="info">{v.confirmed.buyer && v.confirmed.seller ? 'Giao dịch đã hủy.' : TEXT.declined}</Notice> : null}
      {last?.note ? <Notice tone="ok">Người xử lý: {last.note}</Notice> : null}
      {auto ? <Notice tone="info">Hết hạn: hệ thống đã tự xử lý theo quy tắc thời hạn.</Notice> : null}
      <div className="tiles">
        <div className="tile"><small>Bên mua</small><b>{money(v.balances.buyer)}</b></div>
        <div className="tile hold"><small>Đang giữ hộ</small><b>{money(v.balances.escrow)}</b></div>
        <div className="tile"><small>Bên bán</small><b>{money(v.balances.seller)}</b></div>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="primary" onClick={onNew}>Giao dịch mới</button>
      </div>
    </Card>
  );
}

export { isFinal };
