"use client";

import type { FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

type DashboardSummary = {
  totalInvoices: number;
  unpaidInvoices: number;
  paidInvoices: number;
  partialInvoices: number;
  revenueToday: number;
  outstandingAmount: number;
};

type Patient = {
  id: number;
  medicalRecordNumber: string;
  name: string;
  gender: string;
  birthDate: string;
  phone: string;
  address: string;
};

type ServiceItem = {
  id: number;
  code: string;
  name: string;
  category: string;
  price: number;
};

type InvoiceItem = {
  id: number;
  serviceName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

type Payment = {
  id: number;
  method: string;
  amount: number;
  paidAt: string;
  reference: string;
};

type Invoice = {
  id: number;
  number: string;
  patientId: number;
  patientName: string;
  status: "draft" | "unpaid" | "partial" | "paid" | "canceled";
  total: number;
  paid: number;
  createdAt: string;
  items?: InvoiceItem[];
  payments?: Payment[];
};

type InvoiceDraftItem = {
  serviceId: number;
  quantity: number;
};

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const statusLabel: Record<Invoice["status"], string> = {
  draft: "Draft",
  unpaid: "Belum dibayar",
  partial: "Sebagian",
  paid: "Lunas",
  canceled: "Dibatalkan",
};

const paymentMethodLabel: Record<string, string> = {
  cash: "Tunai",
  bank_transfer: "Transfer bank",
  e_wallet: "E-wallet",
  insurance: "Asuransi",
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export default function Home() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("Memuat data billing...");
  const [patientForm, setPatientForm] = useState({
    medicalRecordNumber: "",
    name: "",
    gender: "Perempuan",
    birthDate: "",
    phone: "",
    address: "",
  });
  const [serviceForm, setServiceForm] = useState({
    code: "",
    name: "",
    category: "Konsultasi",
    price: "",
  });
  const [invoicePatientId, setInvoicePatientId] = useState("");
  const [invoiceItems, setInvoiceItems] = useState<InvoiceDraftItem[]>([
    { serviceId: 0, quantity: 1 },
  ]);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");

  const loadData = async () => {
    try {
      const [dashboardData, patientData, serviceData, invoiceData] =
        await Promise.all([
          api<DashboardSummary>("/api/dashboard"),
          api<Patient[]>("/api/patients"),
          api<ServiceItem[]>("/api/services"),
          api<Invoice[]>("/api/invoices"),
        ]);

      setSummary(dashboardData);
      setPatients(patientData);
      setServices(serviceData);
      setInvoices(invoiceData);
      setMessage("Data billing siap digunakan.");
    } catch {
      setMessage(
        "Backend belum terhubung. Jalankan `go run ./cmd/api` dari folder backend.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const invoicePreviewTotal = useMemo(() => {
    return invoiceItems.reduce((total, item) => {
      const service = services.find((entry) => entry.id === item.serviceId);
      return total + (service?.price ?? 0) * item.quantity;
    }, 0);
  }, [invoiceItems, services]);

  const handleCreatePatient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await api<Patient>("/api/patients", {
      method: "POST",
      body: JSON.stringify(patientForm),
    });
    setPatientForm({
      medicalRecordNumber: "",
      name: "",
      gender: "Perempuan",
      birthDate: "",
      phone: "",
      address: "",
    });
    await loadData();
  };

  const handleCreateService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await api<ServiceItem>("/api/services", {
      method: "POST",
      body: JSON.stringify({
        ...serviceForm,
        price: Number(serviceForm.price),
      }),
    });
    setServiceForm({
      code: "",
      name: "",
      category: "Konsultasi",
      price: "",
    });
    await loadData();
  };

  const handleCreateInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanItems = invoiceItems.filter((item) => item.serviceId > 0);
    if (!invoicePatientId || cleanItems.length === 0) {
      setMessage("Pilih pasien dan minimal satu layanan.");
      return;
    }

    const invoice = await api<Invoice>("/api/invoices", {
      method: "POST",
      body: JSON.stringify({
        patientId: Number(invoicePatientId),
        items: cleanItems,
      }),
    });

    setSelectedInvoice(invoice);
    setInvoicePatientId("");
    setInvoiceItems([{ serviceId: 0, quantity: 1 }]);
    await loadData();
  };

  const handleSelectInvoice = async (invoiceId: number) => {
    const invoice = await api<Invoice>(`/api/invoices/${invoiceId}`);
    setSelectedInvoice(invoice);
    setPaymentAmount(String(Math.max(invoice.total - invoice.paid, 0)));
  };

  const handleRecordPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedInvoice) {
      return;
    }

    const payment = await api<Payment>(
      `/api/invoices/${selectedInvoice.id}/payments`,
      {
        method: "POST",
        body: JSON.stringify({
          method: paymentMethod,
          amount: Number(paymentAmount),
          reference: `PAY-${Date.now()}`,
        }),
      },
    );

    setMessage(`Pembayaran ${currency.format(payment.amount)} berhasil dicatat.`);
    setPaymentAmount("");
    await loadData();
    await handleSelectInvoice(selectedInvoice.id);
  };

  return (
    <main className="min-h-screen bg-[#f3f0e8] text-[#17201b]">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-6 md:px-8 lg:px-10">
        <header className="overflow-hidden rounded-[2rem] border border-[#1c2f25]/10 bg-[#122118] text-white shadow-2xl shadow-[#17201b]/15">
          <div className="grid gap-8 p-8 md:grid-cols-[1.2fr_0.8fr] md:p-10">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-[#a9d8bf]">
                SIK Hospital Billing
              </p>
              <h1 className="mt-5 max-w-3xl text-4xl font-black tracking-[-0.05em] md:text-6xl">
                Modul Billing & Pembayaran Rumah Sakit
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-white/75">
                Dashboard tugas kelompok untuk membuat invoice digital,
                mencatat pembayaran tunai, transfer, e-wallet, dan asuransi,
                serta memantau status tagihan pasien.
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-white/10 bg-white/10 p-5 backdrop-blur">
              <p className="text-sm text-white/60">Status sistem</p>
              <p className="mt-3 text-xl font-bold">{message}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadData();
                }}
                className="mt-6 rounded-full bg-[#b8f3ce] px-5 py-3 text-sm font-bold text-[#102017] transition hover:bg-white"
              >
                Muat ulang data
              </button>
            </div>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
          <MetricCard
            label="Total invoice"
            value={summary?.totalInvoices ?? 0}
            loading={loading}
          />
          <MetricCard
            label="Belum dibayar"
            value={summary?.unpaidInvoices ?? 0}
            loading={loading}
          />
          <MetricCard
            label="Sebagian"
            value={summary?.partialInvoices ?? 0}
            loading={loading}
          />
          <MetricCard
            label="Lunas"
            value={summary?.paidInvoices ?? 0}
            loading={loading}
          />
          <MetricCard
            label="Pendapatan hari ini"
            value={currency.format(summary?.revenueToday ?? 0)}
            loading={loading}
          />
          <MetricCard
            label="Sisa tagihan"
            value={currency.format(summary?.outstandingAmount ?? 0)}
            loading={loading}
          />
        </section>

        <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <Panel title="Buat Invoice Digital" eyebrow="Transaksi">
            <form onSubmit={handleCreateInvoice} className="space-y-5">
              <label className="block">
                <span className="field-label">Pasien</span>
                <select
                  value={invoicePatientId}
                  onChange={(event) => setInvoicePatientId(event.target.value)}
                  className="field"
                >
                  <option value="">Pilih pasien</option>
                  {patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.medicalRecordNumber} - {patient.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="field-label">Layanan tagihan</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInvoiceItems((items) => [
                        ...items,
                        { serviceId: 0, quantity: 1 },
                      ])
                    }
                    className="rounded-full border border-[#1c2f25]/15 px-3 py-1 text-xs font-bold"
                  >
                    Tambah item
                  </button>
                </div>

                {invoiceItems.map((item, index) => (
                  <div key={index} className="grid gap-3 md:grid-cols-[1fr_96px]">
                    <select
                      value={item.serviceId}
                      onChange={(event) => {
                        const nextItems = [...invoiceItems];
                        nextItems[index] = {
                          ...item,
                          serviceId: Number(event.target.value),
                        };
                        setInvoiceItems(nextItems);
                      }}
                      className="field"
                    >
                      <option value={0}>Pilih layanan</option>
                      {services.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.name} - {currency.format(service.price)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(event) => {
                        const nextItems = [...invoiceItems];
                        nextItems[index] = {
                          ...item,
                          quantity: Number(event.target.value),
                        };
                        setInvoiceItems(nextItems);
                      }}
                      className="field"
                    />
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-[#edf7ef] p-4">
                <p className="text-sm text-[#496257]">Estimasi total</p>
                <p className="text-3xl font-black tracking-[-0.04em]">
                  {currency.format(invoicePreviewTotal)}
                </p>
              </div>

              <button className="primary-button" type="submit">
                Simpan invoice
              </button>
            </form>
          </Panel>

          <Panel title="Daftar Tagihan" eyebrow="Monitoring">
            <div className="space-y-3">
              {invoices.length === 0 ? (
                <p className="text-sm text-[#627568]">Belum ada invoice.</p>
              ) : (
                invoices.map((invoice) => (
                  <button
                    key={invoice.id}
                    type="button"
                    onClick={() => void handleSelectInvoice(invoice.id)}
                    className="w-full rounded-2xl border border-[#1c2f25]/10 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#1c2f25]/25"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-black">{invoice.number}</p>
                        <p className="text-sm text-[#627568]">
                          {invoice.patientName}
                        </p>
                      </div>
                      <StatusBadge status={invoice.status} />
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                      <span>
                        Total
                        <strong className="block">
                          {currency.format(invoice.total)}
                        </strong>
                      </span>
                      <span>
                        Dibayar
                        <strong className="block">
                          {currency.format(invoice.paid)}
                        </strong>
                      </span>
                      <span>
                        Sisa
                        <strong className="block">
                          {currency.format(invoice.total - invoice.paid)}
                        </strong>
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </Panel>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Panel title="Invoice Digital" eyebrow="Cetak & Pembayaran">
            {selectedInvoice ? (
              <div className="space-y-5">
                <div className="rounded-3xl border border-dashed border-[#1c2f25]/25 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-sm text-[#627568]">Nomor invoice</p>
                      <h2 className="text-2xl font-black">
                        {selectedInvoice.number}
                      </h2>
                      <p className="mt-1 text-sm text-[#627568]">
                        Pasien: {selectedInvoice.patientName}
                      </p>
                    </div>
                    <StatusBadge status={selectedInvoice.status} />
                  </div>

                  <div className="mt-5 overflow-hidden rounded-2xl border border-[#1c2f25]/10">
                    {(selectedInvoice.items ?? []).map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-[1fr_72px_120px] gap-3 border-b border-[#1c2f25]/10 p-3 text-sm last:border-b-0"
                      >
                        <span>{item.serviceName}</span>
                        <span>{item.quantity}x</span>
                        <strong>{currency.format(item.subtotal)}</strong>
                      </div>
                    ))}
                  </div>

                  <div className="mt-5 flex justify-between rounded-2xl bg-[#122118] p-4 text-white">
                    <span>Total tagihan</span>
                    <strong>{currency.format(selectedInvoice.total)}</strong>
                  </div>
                </div>

                {selectedInvoice.status !== "paid" && (
                  <form
                    onSubmit={handleRecordPayment}
                    className="grid gap-3 rounded-3xl bg-[#edf7ef] p-4 md:grid-cols-[1fr_1fr_auto]"
                  >
                    <select
                      value={paymentMethod}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className="field"
                    >
                      <option value="cash">Tunai</option>
                      <option value="bank_transfer">Transfer bank</option>
                      <option value="e_wallet">E-wallet</option>
                      <option value="insurance">Asuransi</option>
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={paymentAmount}
                      onChange={(event) => setPaymentAmount(event.target.value)}
                      className="field"
                      placeholder="Nominal pembayaran"
                    />
                    <button className="primary-button" type="submit">
                      Catat bayar
                    </button>
                  </form>
                )}

                <div>
                  <p className="field-label">Riwayat pembayaran</p>
                  <div className="space-y-2">
                    {(selectedInvoice.payments ?? []).length === 0 ? (
                      <p className="text-sm text-[#627568]">
                        Belum ada pembayaran.
                      </p>
                    ) : (
                      selectedInvoice.payments?.map((payment) => (
                        <div
                          key={payment.id}
                          className="flex justify-between rounded-2xl bg-white p-3 text-sm"
                        >
                          <span>{paymentMethodLabel[payment.method]}</span>
                          <strong>{currency.format(payment.amount)}</strong>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#627568]">
                Pilih invoice dari daftar tagihan untuk melihat detail dan
                mencatat pembayaran.
              </p>
            )}
          </Panel>

          <div className="grid gap-6">
            <Panel title="Tambah Pasien" eyebrow="Data master">
              <form onSubmit={handleCreatePatient} className="space-y-3">
                <input
                  className="field"
                  placeholder="No. rekam medis"
                  value={patientForm.medicalRecordNumber}
                  onChange={(event) =>
                    setPatientForm({
                      ...patientForm,
                      medicalRecordNumber: event.target.value,
                    })
                  }
                />
                <input
                  className="field"
                  placeholder="Nama pasien"
                  value={patientForm.name}
                  onChange={(event) =>
                    setPatientForm({ ...patientForm, name: event.target.value })
                  }
                />
                <div className="grid gap-3 md:grid-cols-2">
                  <select
                    className="field"
                    value={patientForm.gender}
                    onChange={(event) =>
                      setPatientForm({
                        ...patientForm,
                        gender: event.target.value,
                      })
                    }
                  >
                    <option>Perempuan</option>
                    <option>Laki-laki</option>
                  </select>
                  <input
                    className="field"
                    type="date"
                    value={patientForm.birthDate}
                    onChange={(event) =>
                      setPatientForm({
                        ...patientForm,
                        birthDate: event.target.value,
                      })
                    }
                  />
                </div>
                <input
                  className="field"
                  placeholder="No. telepon"
                  value={patientForm.phone}
                  onChange={(event) =>
                    setPatientForm({ ...patientForm, phone: event.target.value })
                  }
                />
                <input
                  className="field"
                  placeholder="Alamat"
                  value={patientForm.address}
                  onChange={(event) =>
                    setPatientForm({
                      ...patientForm,
                      address: event.target.value,
                    })
                  }
                />
                <button className="secondary-button" type="submit">
                  Simpan pasien
                </button>
              </form>
            </Panel>

            <Panel title="Tambah Layanan" eyebrow="Tarif">
              <form onSubmit={handleCreateService} className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <input
                    className="field"
                    placeholder="Kode"
                    value={serviceForm.code}
                    onChange={(event) =>
                      setServiceForm({ ...serviceForm, code: event.target.value })
                    }
                  />
                  <select
                    className="field"
                    value={serviceForm.category}
                    onChange={(event) =>
                      setServiceForm({
                        ...serviceForm,
                        category: event.target.value,
                      })
                    }
                  >
                    <option>Konsultasi</option>
                    <option>Laboratorium</option>
                    <option>Farmasi</option>
                    <option>Tindakan</option>
                    <option>Rawat Inap</option>
                  </select>
                </div>
                <input
                  className="field"
                  placeholder="Nama layanan"
                  value={serviceForm.name}
                  onChange={(event) =>
                    setServiceForm({ ...serviceForm, name: event.target.value })
                  }
                />
                <input
                  className="field"
                  type="number"
                  min="0"
                  placeholder="Tarif layanan"
                  value={serviceForm.price}
                  onChange={(event) =>
                    setServiceForm({
                      ...serviceForm,
                      price: event.target.value,
                    })
                  }
                />
                <button className="secondary-button" type="submit">
                  Simpan layanan
                </button>
              </form>
            </Panel>
          </div>
        </section>
      </section>
    </main>
  );
}

function MetricCard({
  label,
  value,
  loading,
}: {
  label: string;
  value: string | number;
  loading: boolean;
}) {
  return (
    <div className="rounded-3xl border border-[#1c2f25]/10 bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#627568]">
        {label}
      </p>
      <p className="mt-4 text-2xl font-black tracking-[-0.04em]">
        {loading ? "..." : value}
      </p>
    </div>
  );
}

function Panel({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[2rem] border border-[#1c2f25]/10 bg-[#fffdf8] p-5 shadow-sm md:p-6">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#6c806f]">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-2xl font-black tracking-[-0.04em]">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function StatusBadge({ status }: { status: Invoice["status"] }) {
  const tone =
    status === "paid"
      ? "bg-[#dff8e8] text-[#0e5b32]"
      : status === "partial"
        ? "bg-[#fff2ca] text-[#735500]"
        : "bg-[#ffe0d7] text-[#8a2e19]";

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-black ${tone}`}>
      {statusLabel[status]}
    </span>
  );
}
