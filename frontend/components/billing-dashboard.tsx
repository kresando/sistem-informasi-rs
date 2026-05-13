"use client";

import type { CSSProperties, Dispatch, FormEvent, SetStateAction } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ActivityIcon,
  AlertCircleIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  BellIcon,
  CalculatorIcon,
  CalendarDaysIcon,
  CheckCircle2Icon,
  CreditCardIcon,
  FilePlus2Icon,
  FileTextIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  LogOutIcon,
  MoonIcon,
  PlusIcon,
  PrinterIcon,
  ReceiptTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
  SunIcon,
  TimerIcon,
  Trash2Icon,
  UserCircleIcon,
  UserRoundIcon,
  UsersRoundIcon,
  WalletCardsIcon,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Label,
  Pie,
  PieChart,
  XAxis,
} from "recharts";
import { useTheme } from "next-themes";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { createSupabaseClient } from "@/lib/supabase/client";

type DashboardSummary = {
  totalInvoices: number;
  unpaidInvoices: number;
  paidInvoices: number;
  partialInvoices: number;
  revenueToday: number;
  outstandingAmount: number;
};

type ColorTone = "blue" | "emerald" | "amber" | "rose" | "violet" | "slate";

const toneStyles: Record<
  ColorTone,
  {
    icon: string;
    badge: string;
    progress: string;
  }
> = {
  blue: {
    icon: "text-sky-600 dark:text-sky-300",
    badge:
      "border-sky-200/70 bg-sky-500/10 text-sky-700 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-300",
    progress: "bg-sky-500 dark:bg-sky-400",
  },
  emerald: {
    icon: "text-emerald-600 dark:text-emerald-300",
    badge:
      "border-emerald-200/70 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300",
    progress: "bg-emerald-500 dark:bg-emerald-400",
  },
  amber: {
    icon: "text-amber-700 dark:text-amber-300",
    badge:
      "border-amber-200/80 bg-amber-500/10 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-300",
    progress: "bg-amber-500 dark:bg-amber-400",
  },
  rose: {
    icon: "text-rose-600 dark:text-rose-300",
    badge:
      "border-rose-200/80 bg-rose-500/10 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300",
    progress: "bg-rose-500 dark:bg-rose-400",
  },
  violet: {
    icon: "text-violet-600 dark:text-violet-300",
    badge:
      "border-violet-200/80 bg-violet-500/10 text-violet-700 dark:border-violet-400/20 dark:bg-violet-400/10 dark:text-violet-300",
    progress: "bg-violet-500 dark:bg-violet-400",
  },
  slate: {
    icon: "text-muted-foreground",
    badge:
      "border-border bg-muted/60 text-muted-foreground dark:bg-muted/40",
    progress: "bg-muted-foreground",
  },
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
  invoiceId?: number;
  xenditPaymentRequestId?: number;
  method: string;
  amount: number;
  paidAt: string;
  reference: string;
};

type XenditPaymentRequest = {
  id: number;
  invoiceId: number;
  externalId: string;
  xenditInvoiceId: string;
  invoiceUrl: string;
  status: string;
  amount: number;
  currency: string;
  paidAmount: number;
  paymentChannel: string;
  createdAt: string;
  paidAt?: string;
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

type PatientForm = {
  medicalRecordNumber: string;
  name: string;
  gender: string;
  birthDate: string;
  phone: string;
  address: string;
};

type ServiceForm = {
  code: string;
  name: string;
  category: string;
  price: string;
};

type ActiveMenu = "dashboard" | "invoices" | "payments" | "patients" | "services";
type InvoiceStatusChartDatum = {
  status: "paid" | "partial" | "unpaid";
  label: string;
  count: number;
  fill: string;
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
  xendit: "Xendit",
};

const revenueChartConfig = {
  paid: {
    label: "Pendapatan",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const invoiceStatusChartConfig = {
  count: {
    label: "Invoice",
  },
  paid: {
    label: "Lunas",
    color: "var(--chart-2)",
  },
  partial: {
    label: "Sebagian",
    color: "var(--chart-3)",
  },
  unpaid: {
    label: "Belum dibayar",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const navItems: Array<{
  id: ActiveMenu;
  label: string;
  description: string;
  icon: typeof ActivityIcon;
}> = [
  {
    id: "dashboard",
    label: "Dashboard",
    description: "Ringkasan operasional",
    icon: LayoutDashboardIcon,
  },
  {
    id: "invoices",
    label: "Invoice",
    description: "Pembuatan tagihan",
    icon: ReceiptTextIcon,
  },
  {
    id: "payments",
    label: "Pembayaran",
    description: "Pelunasan pasien",
    icon: WalletCardsIcon,
  },
  {
    id: "patients",
    label: "Pasien",
    description: "Data rekam medis",
    icon: UserRoundIcon,
  },
  {
    id: "services",
    label: "Layanan",
    description: "Tarif rumah sakit",
    icon: StethoscopeIcon,
  },
];

const operator = {
  name: "Kresando",
  role: "Super Admin",
  initials: "KR",
};

type OperatorProfile = typeof operator;

type ApiInit = RequestInit & {
  accessToken?: string;
};

async function api<T>(path: string, init?: ApiInit): Promise<T> {
  const { accessToken, headers, ...requestInit } = init ?? {};
  const response = await fetch(path, {
    ...requestInit,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) {
        message = payload.error;
      }
    } catch {
      // keep default message when response body is not JSON
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function formatDateTime(value: string) {
  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsedDate);
}

function formatDate(value: string) {
  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsedDate);
}

function calculateAge(value: string) {
  const birthDate = new Date(value);

  if (Number.isNaN(birthDate.getTime())) {
    return "-";
  }

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return `${age} tahun`;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function getInvoiceDate(invoice: Invoice) {
  const parsedDate = new Date(invoice.createdAt);

  if (Number.isNaN(parsedDate.getTime())) {
    return new Date();
  }

  return parsedDate;
}

function buildRevenueTrend(invoices: Invoice[]) {
  const today = new Date();

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    date.setHours(0, 0, 0, 0);

    const nextDate = new Date(date);
    nextDate.setDate(date.getDate() + 1);

    const paid = invoices
      .filter((invoice) => {
        const invoiceDate = getInvoiceDate(invoice);
        return invoiceDate >= date && invoiceDate < nextDate;
      })
      .reduce((total, invoice) => total + invoice.paid, 0);

    return {
      date: formatShortDate(date),
      paid,
    };
  });
}

function buildInvoiceStatusData(
  summary: DashboardSummary | null,
): InvoiceStatusChartDatum[] {
  return [
    {
      status: "paid",
      label: "Lunas",
      count: summary?.paidInvoices ?? 0,
      fill: "var(--color-paid)",
    },
    {
      status: "partial",
      label: "Sebagian",
      count: summary?.partialInvoices ?? 0,
      fill: "var(--color-partial)",
    },
    {
      status: "unpaid",
      label: "Belum dibayar",
      count: summary?.unpaidInvoices ?? 0,
      fill: "var(--color-unpaid)",
    },
  ];
}

export function BillingDashboard() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseClient(), []);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("Memuat data billing...");
  const [todayLabel, setTodayLabel] = useState("Hari ini");
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>("dashboard");
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [operatorProfile, setOperatorProfile] = useState(operator);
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

  const loadData = useCallback(async (token: string) => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const [dashboardData, patientData, serviceData, invoiceData] =
        await Promise.all([
          api<DashboardSummary>("/api/dashboard", { accessToken: token }),
          api<Patient[]>("/api/patients", { accessToken: token }),
          api<ServiceItem[]>("/api/services", { accessToken: token }),
          api<Invoice[]>("/api/invoices", { accessToken: token }),
        ]);

      setSummary(dashboardData);
      setPatients(patientData);
      setServices(serviceData);
      setInvoices(invoiceData);
      setMessage("Terhubung ke backend");
    } catch {
      setMessage("Backend belum aktif. Jalankan go run ./cmd/api.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTodayLabel(
        new Intl.DateTimeFormat("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(new Date()),
      );
      void supabase.auth.getSession().then(({ data }) => {
        const session = data.session;
        if (!session) {
          router.replace("/login");
          return;
        }

        setAccessToken(session.access_token);
        const displayName =
          session.user.user_metadata.full_name ??
          session.user.user_metadata.name ??
          session.user.email ??
          operator.name;
        setOperatorProfile({
          name: displayName,
          role: "Super Admin",
          initials: getInitials(displayName) || operator.initials,
        });
        void loadData(session.access_token);
      });
    }, 0);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccessToken(session?.access_token ?? null);
      if (!session) {
        router.replace("/login");
      }
    });

    return () => {
      window.clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [loadData, router, supabase]);

  const invoicePreviewTotal = useMemo(() => {
    return invoiceItems.reduce((total, item) => {
      const service = services.find((entry) => entry.id === item.serviceId);
      return total + (service?.price ?? 0) * item.quantity;
    }, 0);
  }, [invoiceItems, services]);

  const recentInvoices = invoices.slice(0, 5);
  const outstandingInvoices = invoices.filter(
    (invoice) =>
      invoice.status !== "canceled" && Math.max(invoice.total - invoice.paid, 0) > 0,
  );
  const activeNavItem =
    navItems.find((item) => item.id === activeMenu) ?? navItems[0];

  const handleCreatePatient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken) {
      return;
    }
    try {
      await api<Patient>("/api/patients", {
        accessToken,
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
      await loadData(accessToken);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan pasien.");
    }
  };

  const handleCreateService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken) {
      return;
    }
    try {
      await api<ServiceItem>("/api/services", {
        accessToken,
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
      await loadData(accessToken);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan layanan.");
    }
  };

  const handleCreateInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken) {
      return;
    }
    const cleanItems = invoiceItems.filter((item) => item.serviceId > 0);
    if (!invoicePatientId || cleanItems.length === 0) {
      setMessage("Pilih pasien dan minimal satu layanan.");
      return;
    }

    try {
      const invoice = await api<Invoice>("/api/invoices", {
        accessToken,
        method: "POST",
        body: JSON.stringify({
          patientId: Number(invoicePatientId),
          items: cleanItems,
        }),
      });

      setSelectedInvoice(invoice);
      setInvoicePatientId("");
      setInvoiceItems([{ serviceId: 0, quantity: 1 }]);
      setMessage("Invoice berhasil dibuat.");
      await loadData(accessToken);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal membuat invoice.");
    }
  };

  const handleSelectInvoice = async (invoiceId: number) => {
    if (!accessToken) {
      return;
    }
    try {
      const invoice = await api<Invoice>(`/api/invoices/${invoiceId}`, {
        accessToken,
      });
      setSelectedInvoice(invoice);
      setPaymentAmount(String(Math.max(invoice.total - invoice.paid, 0)));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal memuat detail invoice.");
    }
  };

  const handleRecordPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedInvoice || !accessToken) {
      return;
    }

    try {
      const payment = await api<Payment>(
        `/api/invoices/${selectedInvoice.id}/payments`,
        {
          accessToken,
          method: "POST",
          body: JSON.stringify({
            method: paymentMethod,
            amount: Number(paymentAmount),
            reference: `PAY-${Date.now()}`,
          }),
        },
      );

      setMessage(`Pembayaran ${currency.format(payment.amount)} dicatat.`);
      setPaymentAmount("");
      await loadData(accessToken);
      await handleSelectInvoice(selectedInvoice.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal mencatat pembayaran.");
    }
  };

  const handleCreateXenditPayment = async () => {
    if (!selectedInvoice || !accessToken) {
      return;
    }

    try {
      const paymentRequest = await api<XenditPaymentRequest>(
        `/api/invoices/${selectedInvoice.id}/xendit-payment`,
        {
          accessToken,
          method: "POST",
        },
      );

      setMessage(`Link Xendit dibuat untuk ${currency.format(paymentRequest.amount)}.`);
      window.open(paymentRequest.invoiceUrl, "_blank", "noopener,noreferrer");
      await loadData(accessToken);
      await handleSelectInvoice(selectedInvoice.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal membuat link Xendit.");
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "16rem",
          "--color-sidebar": "var(--sidebar)",
          "--color-sidebar-foreground": "var(--sidebar-foreground)",
          "--color-sidebar-primary": "var(--sidebar-primary)",
          "--color-sidebar-primary-foreground": "var(--sidebar-primary-foreground)",
          "--color-sidebar-accent": "var(--sidebar-accent)",
          "--color-sidebar-accent-foreground": "var(--sidebar-accent-foreground)",
          "--color-sidebar-border": "var(--sidebar-border)",
          "--color-sidebar-ring": "var(--sidebar-ring)",
        } as CSSProperties
      }
    >
      <Sidebar className="border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] text-[var(--sidebar-foreground)] [&_[data-slot=sidebar-inner]]:bg-[var(--sidebar)] [&_[data-slot=sidebar-inner]]:text-[var(--sidebar-foreground)]">
        <SidebarHeader className="px-4 pb-5 pt-5">
          <div className="flex min-h-18 items-center justify-center rounded-xl bg-[var(--sidebar)] px-2 py-1.5">
            <Image
              src="/brand/rsup-kandou-logo-transparent.png"
              alt="Kemenkes RS R.D. Kandou"
              width={399}
              height={127}
              priority
              className="h-auto w-full max-w-[220px]"
            />
          </div>
        </SidebarHeader>
        <SidebarContent className="px-3 pt-1">
          <SidebarGroup className="gap-3 px-0">
            <SidebarGroupLabel className="px-2 text-[11px] tracking-normal text-[var(--sidebar-foreground)] opacity-65">
              Navigasi
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5">
                {navItems.map((item) => (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      type="button"
                      isActive={activeMenu === item.id}
                      className="relative h-10 rounded-none bg-transparent px-3 text-[var(--sidebar-foreground)] before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-transparent before:transition-colors hover:!bg-transparent hover:text-[var(--sidebar-accent-foreground)] hover:before:bg-[var(--sidebar-border)] active:!bg-transparent data-active:!bg-transparent data-active:font-medium data-active:text-[var(--sidebar-accent-foreground)] data-active:before:!bg-[var(--sidebar-primary)] data-open:hover:!bg-transparent focus-visible:ring-[var(--sidebar-ring)]"
                      onClick={() => setActiveMenu(item.id)}
                    >
                      <item.icon aria-hidden="true" />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="mt-auto px-2.5 pb-3 pt-3">
          <AccountPanel operator={operatorProfile} onLogout={handleLogout} />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 overflow-hidden bg-muted/30">
        <header className="sticky top-0 z-10 flex min-h-16 shrink-0 items-center gap-2 border-b bg-background/95 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/85 sm:px-4 md:gap-3 md:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <SidebarTrigger
              className="size-9 shrink-0 rounded-xl border-transparent bg-transparent text-muted-foreground shadow-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              aria-label="Buka menu navigasi"
            />
            <div className="min-w-0">
              <div className="flex min-w-0 items-baseline gap-2">
                <h1 className="truncate text-lg font-semibold tracking-tight md:text-xl">
                  {activeNavItem.label === "Dashboard"
                    ? "Dashboard Billing"
                    : activeNavItem.label}
                </h1>
              </div>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border bg-muted/50 px-3 py-1.5 text-xs font-medium text-muted-foreground lg:flex">
            <CalendarDaysIcon aria-hidden="true" />
            <span>{todayLabel}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 rounded-xl border border-sky-200/80 bg-transparent text-sky-600 shadow-none hover:bg-transparent hover:text-sky-700 dark:border-sky-400/25 dark:text-sky-300 dark:hover:text-sky-200 sm:size-8"
          >
            <BellIcon aria-hidden="true" />
            <span className="sr-only">Notifikasi</span>
          </Button>
          <ThemeToggle />
          <ProfileMenu operator={operatorProfile} onLogout={handleLogout} />
        </header>

        <ScrollArea className="h-[calc(100svh-4rem)] overflow-x-hidden">
          <main
            id="dashboard"
            className="mx-auto flex min-w-0 max-w-[1440px] flex-col gap-5 p-4 md:p-6 xl:gap-7 xl:p-8"
          >
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-border/70 bg-card/70 px-4 py-2.5 text-sm text-muted-foreground shadow-sm"
            >
              {message}
            </div>

            {activeMenu === "dashboard" && (
              <DashboardOverview
                summary={summary}
                invoices={invoices}
                patients={patients}
                services={services}
                recentInvoices={recentInvoices}
                outstandingInvoices={outstandingInvoices}
                loading={loading}
                setActiveMenu={setActiveMenu}
                onSelectInvoice={handleSelectInvoice}
              />
            )}

            {activeMenu === "invoices" && (
              <InvoiceWorkspace
                patients={patients}
                services={services}
                recentInvoices={recentInvoices}
                invoicePatientId={invoicePatientId}
                invoiceItems={invoiceItems}
                invoicePreviewTotal={invoicePreviewTotal}
                setInvoicePatientId={setInvoicePatientId}
                setInvoiceItems={setInvoiceItems}
                onCreateInvoice={handleCreateInvoice}
                onSelectInvoice={handleSelectInvoice}
              />
            )}

            {activeMenu === "payments" && (
              <PaymentWorkspace
                invoices={invoices}
                outstandingInvoices={outstandingInvoices}
                selectedInvoice={selectedInvoice}
                paymentAmount={paymentAmount}
                paymentMethod={paymentMethod}
                setPaymentAmount={setPaymentAmount}
                setPaymentMethod={setPaymentMethod}
                onRecordPayment={handleRecordPayment}
                onCreateXenditPayment={handleCreateXenditPayment}
                onSelectInvoice={handleSelectInvoice}
              />
            )}

            {activeMenu === "patients" && (
              <PatientWorkspace
                patients={patients}
                invoices={invoices}
                patientForm={patientForm}
                setPatientForm={setPatientForm}
                onCreatePatient={handleCreatePatient}
              />
            )}

            {activeMenu === "services" && (
              <ServicesWorkspace
                services={services}
                serviceForm={serviceForm}
                setServiceForm={setServiceForm}
                onCreateService={handleCreateService}
              />
            )}
          </main>
        </ScrollArea>
      </SidebarInset>
    </SidebarProvider>
  );
}

function DashboardOverview({
  summary,
  invoices,
  patients,
  services,
  recentInvoices,
  outstandingInvoices,
  loading,
  setActiveMenu,
  onSelectInvoice,
}: {
  summary: DashboardSummary | null;
  invoices: Invoice[];
  patients: Patient[];
  services: ServiceItem[];
  recentInvoices: Invoice[];
  outstandingInvoices: Invoice[];
  loading: boolean;
  setActiveMenu: (menu: ActiveMenu) => void;
  onSelectInvoice: (invoiceId: number) => Promise<void>;
}) {
  const totalBilled = invoices.reduce((total, invoice) => total + invoice.total, 0);
  const totalPaid = invoices.reduce((total, invoice) => total + invoice.paid, 0);
  const collectionRate = totalBilled > 0 ? (totalPaid / totalBilled) * 100 : 0;
  const completionRate =
    (summary?.totalInvoices ?? 0) > 0
      ? ((summary?.paidInvoices ?? 0) / (summary?.totalInvoices ?? 1)) * 100
      : 0;
  const revenueTrend = buildRevenueTrend(invoices);
  const statusChartData = buildInvoiceStatusData(summary);

  return (
    <>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total invoice"
          value={summary?.totalInvoices ?? 0}
          description="Semua tagihan tercatat"
          icon={FileTextIcon}
          tone="blue"
          loading={loading}
        />
        <MetricCard
          label="Butuh tindak lanjut"
          value={(summary?.unpaidInvoices ?? 0) + (summary?.partialInvoices ?? 0)}
          description="Belum lunas atau sebagian"
          icon={AlertCircleIcon}
          tone="amber"
          loading={loading}
        />
        <MetricCard
          label="Pendapatan hari ini"
          value={currency.format(summary?.revenueToday ?? 0)}
          description="Pembayaran yang masuk"
          icon={BanknoteIcon}
          tone="emerald"
          loading={loading}
        />
        <MetricCard
          label="Sisa tagihan"
          value={currency.format(summary?.outstandingAmount ?? 0)}
          description="Outstanding invoice"
          icon={CreditCardIcon}
          tone={outstandingInvoices.length > 0 ? "rose" : "slate"}
          loading={loading}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
        <Card className="shadow-sm">
          <CardHeader className="border-b">
            <CardDescription>Command center</CardDescription>
            <CardTitle className="text-2xl tracking-tight">
              Kesehatan billing hari ini
            </CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className={
                  outstandingInvoices.length > 0
                    ? toneStyles.amber.badge
                    : toneStyles.emerald.badge
                }
              >
                {outstandingInvoices.length > 0 ? "Perlu follow-up" : "Stabil"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <div className="grid gap-4 md:grid-cols-3">
              <MiniStat
                label="Terkumpul"
                value={currency.format(totalPaid)}
                icon={CheckCircle2Icon}
                tone="emerald"
              />
              <MiniStat
                label="Nilai invoice"
                value={currency.format(totalBilled)}
                icon={ReceiptTextIcon}
                tone="blue"
              />
              <MiniStat
                label="Data master"
                value={`${patients.length} pasien`}
                icon={UsersRoundIcon}
                tone="violet"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <ProgressInsight
                label="Rasio koleksi"
                value={`${Math.round(collectionRate)}%`}
                description="Dari total nilai invoice"
                percent={collectionRate}
                tone="emerald"
              />
              <ProgressInsight
                label="Invoice lunas"
                value={`${Math.round(completionRate)}%`}
                description="Dari seluruh invoice"
                percent={completionRate}
                tone="blue"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="border-b">
            <CardTitle>Aksi cepat</CardTitle>
            <CardDescription>
              Jalur kerja utama untuk operator billing.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <QuickAction
              title="Buat invoice pasien"
              description="Masuk ke form pembuatan tagihan layanan."
              icon={ReceiptTextIcon}
              tone="blue"
              onClick={() => setActiveMenu("invoices")}
            />
            <QuickAction
              title="Catat pembayaran"
              description="Pilih invoice dan rekam pelunasan."
              icon={WalletCardsIcon}
              tone="emerald"
              onClick={() => setActiveMenu("payments")}
            />
            <QuickAction
              title="Kelola tarif layanan"
              description={`${services.length} layanan tersedia saat ini.`}
              icon={StethoscopeIcon}
              tone="violet"
              onClick={() => setActiveMenu("services")}
            />
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
        <RevenueTrendChart data={revenueTrend} />
        <InvoiceStatusChart data={statusChartData} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(360px,0.9fr)_minmax(0,1.1fr)]">
        <Card className="shadow-sm">
          <CardHeader className="border-b">
            <CardTitle>Prioritas tagihan</CardTitle>
            <CardDescription>
              Invoice yang masih memiliki sisa pembayaran.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {outstandingInvoices.length === 0 ? (
              <EmptyState
                title="Tidak ada outstanding"
                description="Semua invoice aktif sudah lunas atau belum ada tagihan baru."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {outstandingInvoices.slice(0, 5).map((invoice) => (
                  <button
                    key={invoice.id}
                    type="button"
                    onClick={() => {
                      setActiveMenu("payments");
                      void onSelectInvoice(invoice.id);
                    }}
                    className="flex items-center justify-between gap-4 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {invoice.number}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {invoice.patientName}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold">
                        {currency.format(invoice.total - invoice.paid)}
                      </p>
                      <StatusBadge status={invoice.status} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="border-b">
            <CardTitle>Aktivitas invoice terbaru</CardTitle>
            <CardDescription>
              Jejak invoice terakhir untuk monitoring cepat.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentInvoices.length === 0 ? (
              <EmptyState
                title="Belum ada aktivitas"
                description="Invoice baru akan tampil di timeline ini."
              />
            ) : (
              <div className="flex flex-col gap-3">
                {recentInvoices.map((invoice) => (
                  <button
                    key={invoice.id}
                    type="button"
                    onClick={() => {
                      setActiveMenu("payments");
                      void onSelectInvoice(invoice.id);
                    }}
                    className="grid gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/50 md:grid-cols-[1fr_auto]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <TimerIcon aria-hidden="true" />
                        <p className="truncate text-sm font-medium">
                          {invoice.number}
                        </p>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {invoice.patientName}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 md:justify-end">
                      <p className="text-sm font-semibold">
                        {currency.format(invoice.total)}
                      </p>
                      <StatusBadge status={invoice.status} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  );
}

function RevenueTrendChart({
  data,
}: {
  data: Array<{ date: string; paid: number }>;
}) {
  const total = data.reduce((sum, item) => sum + item.paid, 0);

  return (
    <Card className="shadow-sm">
      <CardHeader className="border-b">
        <CardDescription>Tren 7 hari</CardDescription>
        <CardTitle>Pendapatan pembayaran</CardTitle>
        <CardAction>
          <Badge variant="outline" className={toneStyles.emerald.badge}>
            {currency.format(total)}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={revenueChartConfig}
          className="h-[260px] w-full"
        >
          <BarChart accessibilityLayer data={data}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(value) => currency.format(Number(value))}
                />
              }
            />
            <Bar dataKey="paid" fill="var(--color-paid)" radius={[8, 8, 2, 2]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function InvoiceStatusChart({
  data,
}: {
  data: InvoiceStatusChartDatum[];
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className="shadow-sm">
      <CardHeader className="border-b">
        <CardDescription>Komposisi status</CardDescription>
        <CardTitle>Status invoice</CardTitle>
        <CardAction>
          <Badge
            variant="outline"
            className={total > 0 ? toneStyles.blue.badge : toneStyles.slate.badge}
          >
            {total} invoice
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <EmptyState
            title="Belum ada status"
            description="Komposisi invoice akan tampil setelah tagihan dibuat."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-[220px_1fr] xl:grid-cols-1 2xl:grid-cols-[220px_1fr]">
            <ChartContainer
              config={invoiceStatusChartConfig}
              className="mx-auto aspect-square h-[220px]"
            >
              <PieChart accessibilityLayer>
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel nameKey="status" />}
                />
                <Pie
                  data={data}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={64}
                  strokeWidth={5}
                >
                  <Label
                    content={({ viewBox }) => {
                      if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                        return (
                          <text
                            x={viewBox.cx}
                            y={viewBox.cy}
                            textAnchor="middle"
                            dominantBaseline="middle"
                          >
                            <tspan
                              x={viewBox.cx}
                              y={viewBox.cy}
                              className="fill-foreground text-3xl font-semibold"
                            >
                              {total}
                            </tspan>
                            <tspan
                              x={viewBox.cx}
                              y={(viewBox.cy ?? 0) + 24}
                              className="fill-muted-foreground text-xs"
                            >
                              invoice
                            </tspan>
                          </text>
                        );
                      }
                    }}
                  />
                </Pie>
              </PieChart>
            </ChartContainer>
            <div className="flex flex-col justify-center gap-3">
              {data.map((item) => (
                <div
                  key={item.status}
                  className="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: item.fill }}
                    />
                    <span className="text-sm font-medium">{item.label}</span>
                  </div>
                  <span className="text-sm font-semibold">{item.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
  tone = "slate",
}: {
  label: string;
  value: string;
  icon: typeof ActivityIcon;
  tone?: ColorTone;
}) {
  return (
    <div className="rounded-xl border bg-muted/20 p-4 transition-colors hover:bg-muted/30">
      <div
        className={cn(
          "mb-3 flex size-8 items-center justify-center rounded-lg",
          toneStyles[tone].icon,
        )}
      >
        <Icon aria-hidden="true" />
      </div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function ProgressInsight({
  label,
  value,
  description,
  percent,
  tone = "blue",
}: {
  label: string;
  value: string;
  description: string;
  percent: number;
  tone?: ColorTone;
}) {
  return (
    <div className="rounded-xl border p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <p className="text-lg font-semibold">{value}</p>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", toneStyles[tone].progress)}
          style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }}
        />
      </div>
    </div>
  );
}

function QuickAction({
  title,
  description,
  icon: Icon,
  tone = "blue",
  onClick,
}: {
  title: string;
  description: string;
  icon: typeof ActivityIcon;
  tone?: ColorTone;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/40"
    >
      <div
        className={cn(
          "flex size-9 items-center justify-center rounded-lg transition-transform group-hover:scale-105",
          toneStyles[tone].icon,
        )}
      >
        <Icon aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <ArrowUpRightIcon
        className="text-muted-foreground transition-colors group-hover:text-foreground"
        aria-hidden="true"
      />
    </button>
  );
}

function InvoiceWorkspace({
  patients,
  services,
  recentInvoices,
  invoicePatientId,
  invoiceItems,
  invoicePreviewTotal,
  setInvoicePatientId,
  setInvoiceItems,
  onCreateInvoice,
  onSelectInvoice,
}: {
  patients: Patient[];
  services: ServiceItem[];
  recentInvoices: Invoice[];
  invoicePatientId: string;
  invoiceItems: InvoiceDraftItem[];
  invoicePreviewTotal: number;
  setInvoicePatientId: (value: string) => void;
  setInvoiceItems: Dispatch<SetStateAction<InvoiceDraftItem[]>>;
  onCreateInvoice: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onSelectInvoice: (invoiceId: number) => Promise<void>;
}) {
  const selectedPatient = patients.find(
    (patient) => patient.id === Number(invoicePatientId),
  );
  const composedItems = invoiceItems
    .map((item) => {
      const service = services.find((entry) => entry.id === item.serviceId);

      return {
        ...item,
        service,
        subtotal: (service?.price ?? 0) * item.quantity,
      };
    })
    .filter((item) => item.service);
  const totalQuantity = composedItems.reduce(
    (total, item) => total + item.quantity,
    0,
  );
  const canSubmitInvoice = Boolean(selectedPatient && composedItems.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 md:grid-cols-3">
        <WorkspaceStat
          label="Pasien tersedia"
          value={patients.length.toString()}
          description="Siap dipilih untuk invoice"
          icon={UsersRoundIcon}
          tone="violet"
        />
        <WorkspaceStat
          label="Layanan aktif"
          value={services.length.toString()}
          description="Tarif dapat dipakai"
          icon={StethoscopeIcon}
          tone="emerald"
        />
        <WorkspaceStat
          label="Estimasi tagihan"
          value={currency.format(invoicePreviewTotal)}
          description={`${totalQuantity} item layanan`}
          icon={CalculatorIcon}
          tone="blue"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.78fr)]">
        <Card className="shadow-sm">
          <CardHeader className="border-b">
            <CardDescription>Invoice baru</CardDescription>
            <CardTitle className="text-xl tracking-tight">
              Penerbitan invoice pasien
            </CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className={
                  canSubmitInvoice ? toneStyles.blue.badge : toneStyles.slate.badge
                }
              >
                {canSubmitInvoice ? "Siap disimpan" : "Lengkapi data"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <form onSubmit={onCreateInvoice} className="flex flex-col gap-6">
              <FieldGroup>
                <FieldSet className="rounded-xl border bg-muted/20 p-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "flex size-9 items-center justify-center rounded-lg",
                        toneStyles.violet.icon,
                      )}
                    >
                      <UserRoundIcon aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <FieldLabel htmlFor="invoice-patient">
                        1. Pilih pasien
                      </FieldLabel>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Pasien akan menjadi pemilik invoice dan riwayat pembayaran.
                      </p>
                    </div>
                  </div>

                  <NativeSelect
                    id="invoice-patient"
                    className="w-full"
                    value={invoicePatientId}
                    onChange={(event) => setInvoicePatientId(event.target.value)}
                  >
                    <NativeSelectOption value="">Pilih pasien</NativeSelectOption>
                    {patients.map((patient) => (
                      <NativeSelectOption key={patient.id} value={patient.id}>
                        {patient.medicalRecordNumber} - {patient.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>

                  {selectedPatient ? (
                    <div className="grid gap-3 rounded-xl border bg-background p-3 text-sm md:grid-cols-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Pasien</p>
                        <p className="font-medium">{selectedPatient.name}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Rekam medis
                        </p>
                        <p className="font-medium">
                          {selectedPatient.medicalRecordNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Kontak</p>
                        <p className="font-medium">
                          {selectedPatient.phone || "-"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed bg-background p-3 text-sm text-muted-foreground">
                      Pilih pasien untuk menampilkan identitas singkat.
                    </div>
                  )}
                </FieldSet>

                <FieldSet className="rounded-xl border bg-muted/20 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          "flex size-9 items-center justify-center rounded-lg",
                          toneStyles.blue.icon,
                        )}
                      >
                        <ListChecksIcon aria-hidden="true" />
                      </div>
                      <div>
                        <FieldLabel>2. Susun layanan tagihan</FieldLabel>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Tambahkan tindakan, obat, laboratorium, atau rawat inap.
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setInvoiceItems((items) => [
                          ...items,
                          { serviceId: 0, quantity: 1 },
                        ])
                      }
                    >
                      <PlusIcon data-icon="inline-start" aria-hidden="true" />
                      Item
                    </Button>
                  </div>

                  <div className="flex flex-col gap-3">
                    {invoiceItems.map((item, index) => {
                      const service = services.find(
                        (entry) => entry.id === item.serviceId,
                      );
                      const subtotal = (service?.price ?? 0) * item.quantity;

                      return (
                        <div
                          key={index}
                          className="grid gap-3 rounded-xl border bg-background p-3 lg:grid-cols-[minmax(0,1fr)_96px_112px_36px]"
                        >
                          <Field>
                            <FieldLabel htmlFor={`invoice-service-${index}`}>
                              Layanan
                            </FieldLabel>
                            <NativeSelect
                              id={`invoice-service-${index}`}
                              className="w-full"
                              value={String(item.serviceId)}
                              onChange={(event) => {
                                const nextItems = [...invoiceItems];
                                nextItems[index] = {
                                  ...item,
                                  serviceId: Number(event.target.value),
                                };
                                setInvoiceItems(nextItems);
                              }}
                            >
                              <NativeSelectOption value="0">
                                Pilih layanan
                              </NativeSelectOption>
                              {services.map((serviceItem) => (
                                <NativeSelectOption
                                  key={serviceItem.id}
                                  value={serviceItem.id}
                                >
                                  {serviceItem.name} -{" "}
                                  {currency.format(serviceItem.price)}
                                </NativeSelectOption>
                              ))}
                            </NativeSelect>
                          </Field>
                          <Field>
                            <FieldLabel htmlFor={`invoice-quantity-${index}`}>
                              Qty
                            </FieldLabel>
                            <Input
                              id={`invoice-quantity-${index}`}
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
                            />
                          </Field>
                          <div className="flex flex-col justify-end">
                            <p className="mb-2 text-sm font-medium">Subtotal</p>
                            <div className="flex h-8 items-center rounded-lg border bg-muted/30 px-2.5 text-sm font-semibold">
                              {currency.format(subtotal)}
                            </div>
                          </div>
                          <div className="flex items-end">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={invoiceItems.length === 1}
                              onClick={() =>
                                setInvoiceItems((items) =>
                                  items.filter((_, itemIndex) => itemIndex !== index),
                                )
                              }
                            >
                              <Trash2Icon aria-hidden="true" />
                              <span className="sr-only">Hapus item</span>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </FieldSet>
              </FieldGroup>

              <Button type="submit" size="lg" disabled={!canSubmitInvoice}>
                <FilePlus2Icon data-icon="inline-start" aria-hidden="true" />
                Terbitkan invoice
              </Button>
            </form>
          </CardContent>
        </Card>

        <InvoicePreviewCard
          selectedPatient={selectedPatient}
          items={composedItems}
          invoicePreviewTotal={invoicePreviewTotal}
          canSubmitInvoice={canSubmitInvoice}
        />
      </section>

      <RecentInvoiceCard
        invoices={recentInvoices}
        onSelectInvoice={onSelectInvoice}
      />
    </div>
  );
}

function WorkspaceStat({
  label,
  value,
  description,
  icon: Icon,
  tone = "slate",
}: {
  label: string;
  value: string;
  description: string;
  icon: typeof ActivityIcon;
  tone?: ColorTone;
}) {
  return (
    <Card size="sm" className="shadow-sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tracking-tight">
          {value}
        </CardTitle>
        <CardAction>
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-lg",
              toneStyles[tone].icon,
            )}
          >
            <Icon aria-hidden="true" />
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

function InvoicePreviewCard({
  selectedPatient,
  items,
  invoicePreviewTotal,
  canSubmitInvoice,
}: {
  selectedPatient?: Patient;
  items: Array<InvoiceDraftItem & { service?: ServiceItem; subtotal: number }>;
  invoicePreviewTotal: number;
  canSubmitInvoice: boolean;
}) {
  return (
    <Card className="shadow-sm xl:sticky xl:top-24 xl:self-start">
      <CardHeader className="border-b">
        <CardDescription>Preview</CardDescription>
        <CardTitle>Ringkasan invoice</CardTitle>
        <CardAction>
          <Badge
            variant="outline"
            className={canSubmitInvoice ? toneStyles.blue.badge : toneStyles.slate.badge}
          >
            {canSubmitInvoice ? "Valid" : "Draft"}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="rounded-xl border bg-muted/20 p-4">
          <p className="text-sm text-muted-foreground">Pasien</p>
          <p className="mt-1 text-base font-semibold">
            {selectedPatient?.name ?? "Belum dipilih"}
          </p>
          <p className="text-sm text-muted-foreground">
            {selectedPatient?.medicalRecordNumber ??
              "Pilih pasien dari form penerbitan."}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium">Item tagihan</p>
            <Badge variant="outline" className={toneStyles.slate.badge}>
              {items.length} item
            </Badge>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
              Belum ada layanan valid yang dipilih.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {items.map((item, index) => (
                <div
                  key={`${item.serviceId}-${index}`}
                  className="flex items-start justify-between gap-3 rounded-xl border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {item.service?.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity} x {currency.format(item.service?.price ?? 0)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold">
                    {currency.format(item.subtotal)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-3">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">Total invoice</span>
          <strong className="text-xl">{currency.format(invoicePreviewTotal)}</strong>
        </div>
        <p className="text-xs text-muted-foreground">
          Invoice akan tersimpan sebagai tagihan pasien setelah diterbitkan.
        </p>
      </CardFooter>
    </Card>
  );
}

function PaymentWorkspace({
  invoices,
  outstandingInvoices,
  selectedInvoice,
  paymentAmount,
  paymentMethod,
  setPaymentAmount,
  setPaymentMethod,
  onRecordPayment,
  onCreateXenditPayment,
  onSelectInvoice,
}: {
  invoices: Invoice[];
  outstandingInvoices: Invoice[];
  selectedInvoice: Invoice | null;
  paymentAmount: string;
  paymentMethod: string;
  setPaymentAmount: (value: string) => void;
  setPaymentMethod: (value: string) => void;
  onRecordPayment: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCreateXenditPayment: () => Promise<void>;
  onSelectInvoice: (invoiceId: number) => Promise<void>;
}) {
  const paidInvoices = invoices.filter((invoice) => invoice.status === "paid");
  const totalOutstanding = outstandingInvoices.reduce(
    (total, invoice) => total + Math.max(invoice.total - invoice.paid, 0),
    0,
  );
  const selectedRemaining = selectedInvoice
    ? Math.max(selectedInvoice.total - selectedInvoice.paid, 0)
    : 0;
  const prioritizedInvoices = [...outstandingInvoices].sort(
    (first, second) =>
      Math.max(second.total - second.paid, 0) -
      Math.max(first.total - first.paid, 0),
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 md:grid-cols-3">
        <WorkspaceStat
          label="Outstanding"
          value={currency.format(totalOutstanding)}
          description={`${outstandingInvoices.length} invoice perlu pelunasan`}
          icon={AlertCircleIcon}
          tone={outstandingInvoices.length > 0 ? "rose" : "slate"}
        />
        <WorkspaceStat
          label="Invoice lunas"
          value={String(paidInvoices.length)}
          description="Tagihan yang sudah selesai dibayar"
          icon={CheckCircle2Icon}
          tone="emerald"
        />
        <WorkspaceStat
          label="Invoice aktif"
          value={
            selectedInvoice
              ? currency.format(selectedRemaining)
              : "Belum dipilih"
          }
          description="Sisa tagihan dari invoice yang sedang dibuka"
          icon={WalletCardsIcon}
          tone={selectedInvoice ? "blue" : "slate"}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(340px,0.9fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-6">
          <Card className="shadow-sm">
            <CardHeader className="border-b">
              <CardDescription>Payment queue</CardDescription>
              <CardTitle>Prioritas pelunasan</CardTitle>
              <CardAction>
                <Badge
                  variant="outline"
                  className={
                    prioritizedInvoices.length > 0
                      ? toneStyles.amber.badge
                      : toneStyles.slate.badge
                  }
                >
                  {prioritizedInvoices.length} menunggu
                </Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              {prioritizedInvoices.length === 0 ? (
                <EmptyState
                  title="Tidak ada tagihan tertunda"
                  description="Semua invoice sudah lunas atau belum ada invoice aktif."
                />
              ) : (
                <div className="flex flex-col gap-2">
                  {prioritizedInvoices.map((invoice) => {
                    const remaining = Math.max(invoice.total - invoice.paid, 0);
                    const isSelected = selectedInvoice?.id === invoice.id;

                    return (
                      <button
                        key={invoice.id}
                        type="button"
                        onClick={() => void onSelectInvoice(invoice.id)}
                        className={`rounded-xl border p-4 text-left transition-colors hover:bg-muted/50 ${
                          isSelected
                            ? "border-primary bg-primary/5"
                            : "bg-card"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {invoice.number}
                            </p>
                            <p className="mt-1 truncate text-sm text-muted-foreground">
                              {invoice.patientName}
                            </p>
                          </div>
                          <StatusBadge status={invoice.status} />
                        </div>
                        <div className="mt-4 grid gap-3 rounded-lg bg-muted/30 p-3 text-sm sm:grid-cols-2">
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Sudah dibayar
                            </p>
                            <p className="font-medium">
                              {currency.format(invoice.paid)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Sisa tagihan
                            </p>
                            <p className="font-semibold">
                              {currency.format(remaining)}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <InvoiceTableCard
            invoices={invoices}
            outstandingCount={outstandingInvoices.length}
            onSelectInvoice={onSelectInvoice}
          />
        </div>

        <Card className="shadow-sm xl:sticky xl:top-24 xl:self-start">
          <CardHeader className="border-b">
            <CardDescription>Payment desk</CardDescription>
            <CardTitle>Catat pembayaran pasien</CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className={
                  selectedInvoice ? toneStyles.blue.badge : toneStyles.slate.badge
                }
              >
                {selectedInvoice ? "Invoice terbuka" : "Belum dipilih"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            {selectedInvoice ? (
              <InvoiceDetail
                invoice={selectedInvoice}
                paymentAmount={paymentAmount}
                paymentMethod={paymentMethod}
                setPaymentAmount={setPaymentAmount}
                setPaymentMethod={setPaymentMethod}
                onRecordPayment={onRecordPayment}
                onCreateXenditPayment={onCreateXenditPayment}
              />
            ) : (
              <EmptyState
                title="Pilih invoice"
                description="Klik salah satu invoice outstanding untuk membuka detail dan mencatat pembayaran."
              />
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function PatientWorkspace({
  patients,
  invoices,
  patientForm,
  setPatientForm,
  onCreatePatient,
}: {
  patients: Patient[];
  invoices: Invoice[];
  patientForm: PatientForm;
  setPatientForm: (value: PatientForm) => void;
  onCreatePatient: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const patientsWithInvoices = new Set(invoices.map((invoice) => invoice.patientId));
  const patientsWithContact = patients.filter((patient) => patient.phone).length;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 md:grid-cols-3">
        <WorkspaceStat
          label="Total pasien"
          value={String(patients.length)}
          description="Pasien yang sudah terdaftar di modul billing"
          icon={UsersRoundIcon}
          tone="violet"
        />
        <WorkspaceStat
          label="Pasien bertagihan"
          value={String(patientsWithInvoices.size)}
          description="Pasien yang sudah memiliki riwayat invoice"
          icon={ReceiptTextIcon}
          tone="blue"
        />
        <WorkspaceStat
          label="Kontak aktif"
          value={String(patientsWithContact)}
          description="Data pasien dengan nomor telepon tercatat"
          icon={UserCircleIcon}
          tone="emerald"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(360px,0.88fr)_minmax(0,1.12fr)]">
        <PatientRegistrationCard
          patientForm={patientForm}
          setPatientForm={setPatientForm}
          onCreatePatient={onCreatePatient}
        />
        <PatientDirectoryCard patients={patients} invoices={invoices} />
      </section>
    </div>
  );
}

function ServicesWorkspace({
  services,
  serviceForm,
  setServiceForm,
  onCreateService,
}: {
  services: ServiceItem[];
  serviceForm: ServiceForm;
  setServiceForm: (value: ServiceForm) => void;
  onCreateService: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const categoryCount = new Set(services.map((service) => service.category)).size;
  const averagePrice =
    services.length > 0
      ? services.reduce((total, service) => total + service.price, 0) /
        services.length
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 md:grid-cols-3">
        <WorkspaceStat
          label="Total layanan"
          value={String(services.length)}
          description="Tarif aktif yang bisa dipakai di invoice"
          icon={StethoscopeIcon}
          tone="emerald"
        />
        <WorkspaceStat
          label="Kategori tarif"
          value={String(categoryCount)}
          description="Kelompok layanan untuk memudahkan pencarian"
          icon={ListChecksIcon}
          tone="violet"
        />
        <WorkspaceStat
          label="Rata-rata tarif"
          value={currency.format(averagePrice)}
          description="Estimasi harga tengah katalog layanan"
          icon={CalculatorIcon}
          tone="blue"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(340px,0.82fr)_minmax(0,1.18fr)]">
        <ServiceFormCard
          serviceForm={serviceForm}
          setServiceForm={setServiceForm}
          onCreateService={onCreateService}
        />
        <div className="flex flex-col gap-6">
          <ServiceCategoryOverview services={services} />
          <ServicesTableCard services={services} />
        </div>
      </section>
    </div>
  );
}

function PatientRegistrationCard({
  patientForm,
  setPatientForm,
  onCreatePatient,
}: {
  patientForm: PatientForm;
  setPatientForm: (value: PatientForm) => void;
  onCreatePatient: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const canSubmitPatient =
    patientForm.medicalRecordNumber.trim() !== "" &&
    patientForm.name.trim() !== "" &&
    patientForm.birthDate.trim() !== "";

  return (
    <Card className="shadow-sm xl:sticky xl:top-24 xl:self-start">
      <CardHeader className="border-b">
        <CardDescription>Registrasi</CardDescription>
        <CardTitle>Data identitas pasien</CardTitle>
        <CardAction>
          <Badge
            variant="outline"
            className={
              canSubmitPatient ? toneStyles.emerald.badge : toneStyles.slate.badge
            }
          >
            {canSubmitPatient ? "Siap simpan" : "Draft"}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={onCreatePatient} className="flex flex-col gap-5">
          <FieldGroup>
            <div className="grid gap-3 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="medical-record">No. rekam medis</FieldLabel>
                <Input
                  id="medical-record"
                  placeholder="RM-0004"
                  value={patientForm.medicalRecordNumber}
                  onChange={(event) =>
                    setPatientForm({
                      ...patientForm,
                      medicalRecordNumber: event.target.value,
                    })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="patient-name">Nama pasien</FieldLabel>
                <Input
                  id="patient-name"
                  placeholder="Nama lengkap pasien"
                  value={patientForm.name}
                  onChange={(event) =>
                    setPatientForm({ ...patientForm, name: event.target.value })
                  }
                />
              </Field>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="patient-gender">Jenis kelamin</FieldLabel>
                <NativeSelect
                  id="patient-gender"
                  className="w-full"
                  value={patientForm.gender}
                  onChange={(event) =>
                    setPatientForm({
                      ...patientForm,
                      gender: event.target.value,
                    })
                  }
                >
                  <NativeSelectOption>Perempuan</NativeSelectOption>
                  <NativeSelectOption>Laki-laki</NativeSelectOption>
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="patient-birthdate">
                  Tanggal lahir
                </FieldLabel>
                <Input
                  id="patient-birthdate"
                  type="date"
                  value={patientForm.birthDate}
                  onChange={(event) =>
                    setPatientForm({
                      ...patientForm,
                      birthDate: event.target.value,
                    })
                  }
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="patient-phone">No. telepon</FieldLabel>
              <Input
                id="patient-phone"
                placeholder="08xxxxxxxxxx"
                value={patientForm.phone}
                onChange={(event) =>
                  setPatientForm({ ...patientForm, phone: event.target.value })
                }
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="patient-address">Alamat</FieldLabel>
              <Input
                id="patient-address"
                placeholder="Alamat domisili pasien"
                value={patientForm.address}
                onChange={(event) =>
                  setPatientForm({
                    ...patientForm,
                    address: event.target.value,
                  })
                }
              />
            </Field>
          </FieldGroup>

          <div className="rounded-xl border bg-muted/30 p-4">
            <p className="text-sm font-medium">
              {patientForm.name || "Nama pasien belum diisi"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {patientForm.medicalRecordNumber || "Nomor rekam medis"} ·{" "}
              {patientForm.birthDate
                ? calculateAge(patientForm.birthDate)
                : "Tanggal lahir belum diisi"}
            </p>
          </div>

          <Button type="submit" size="lg" disabled={!canSubmitPatient}>
            <UserRoundIcon data-icon="inline-start" aria-hidden="true" />
            Simpan pasien
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PatientDirectoryCard({
  patients,
  invoices,
}: {
  patients: Patient[];
  invoices: Invoice[];
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="border-b">
        <CardDescription>Direktori</CardDescription>
        <CardTitle>Daftar pasien</CardTitle>
        <CardAction>
          <Badge variant="outline" className={toneStyles.violet.badge}>
            {patients.length} pasien
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        {patients.length === 0 ? (
          <EmptyState
            title="Belum ada pasien"
            description="Pasien yang baru diregistrasi akan tampil di direktori ini."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {patients.map((patient) => {
              const patientInvoices = invoices.filter(
                (invoice) => invoice.patientId === patient.id,
              );
              const outstanding = patientInvoices.reduce(
                (total, invoice) => total + Math.max(invoice.total - invoice.paid, 0),
                0,
              );

              return (
                <div
                  key={patient.id}
                  className="grid gap-4 rounded-2xl border bg-card p-4 md:grid-cols-[minmax(0,1fr)_minmax(220px,0.5fr)]"
                >
                  <div className="flex min-w-0 gap-3">
                    <Avatar className="shrink-0">
                      <AvatarFallback>{getInitials(patient.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">
                          {patient.name}
                        </p>
                        <Badge variant="outline" className={toneStyles.violet.badge}>
                          {patient.gender}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {patient.medicalRecordNumber} ·{" "}
                        {calculateAge(patient.birthDate)}
                      </p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {patient.address || "Alamat belum dicatat"}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 rounded-xl bg-muted/30 p-3 text-sm sm:grid-cols-3 md:grid-cols-1">
                    <div>
                      <p className="text-xs text-muted-foreground">Kontak</p>
                      <p className="truncate font-medium">
                        {patient.phone || "Belum ada"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Tanggal lahir</p>
                      <p className="font-medium">{formatDate(patient.birthDate)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Outstanding</p>
                      <p className="font-semibold">{currency.format(outstanding)}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ServiceCategoryOverview({ services }: { services: ServiceItem[] }) {
  const categoryStats = Object.values(
    services.reduce<
      Record<string, { category: string; count: number; totalPrice: number }>
    >((groups, service) => {
      const current = groups[service.category] ?? {
        category: service.category,
        count: 0,
        totalPrice: 0,
      };

      groups[service.category] = {
        ...current,
        count: current.count + 1,
        totalPrice: current.totalPrice + service.price,
      };

      return groups;
    }, {}),
  ).sort((first, second) => second.count - first.count);
  const maxCount = Math.max(...categoryStats.map((item) => item.count), 1);

  return (
    <Card className="shadow-sm">
      <CardHeader className="border-b">
        <CardDescription>Komposisi</CardDescription>
        <CardTitle>Kategori layanan</CardTitle>
        <CardAction>
          <Badge variant="outline" className={toneStyles.violet.badge}>
            {categoryStats.length} kategori
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        {categoryStats.length === 0 ? (
          <EmptyState
            title="Belum ada kategori"
            description="Kategori layanan akan muncul setelah tarif pertama disimpan."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {categoryStats.map((item) => {
              const average = item.totalPrice / item.count;
              const percent = (item.count / maxCount) * 100;

              return (
                <div key={item.category} className="rounded-2xl border p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold">{item.category}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.count} layanan tersedia
                      </p>
                    </div>
                    <Badge variant="outline" className={toneStyles.blue.badge}>
                      {currency.format(average)}
                    </Badge>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full", toneStyles.violet.progress)}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function RecentInvoiceCard({
  invoices,
  onSelectInvoice,
}: {
  invoices: Invoice[];
  onSelectInvoice: (invoiceId: number) => Promise<void>;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="border-b">
        <CardTitle>Invoice terbaru</CardTitle>
        <CardDescription>
          Klik invoice untuk melihat detail dan mencatat pembayaran.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {invoices.length === 0 ? (
          <EmptyState
            title="Belum ada invoice"
            description="Buat invoice pertama dari form di samping."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {invoices.map((invoice) => (
              <button
                key={invoice.id}
                type="button"
                onClick={() => void onSelectInvoice(invoice.id)}
                className="flex items-center justify-between gap-4 rounded-xl border bg-card p-3 text-left text-card-foreground transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{invoice.number}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {invoice.patientName}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <p className="text-sm font-medium">
                    {currency.format(invoice.total - invoice.paid)}
                  </p>
                  <StatusBadge status={invoice.status} />
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function InvoiceTableCard({
  invoices,
  outstandingCount,
  onSelectInvoice,
}: {
  invoices: Invoice[];
  outstandingCount: number;
  onSelectInvoice: (invoiceId: number) => Promise<void>;
}) {
  return (
    <Card className="shadow-sm">
      <CardHeader className="border-b">
        <CardTitle>Daftar semua tagihan</CardTitle>
        <CardDescription>
          Monitoring status invoice untuk presentasi modul billing.
        </CardDescription>
        <CardAction>
          <Badge
            variant="outline"
            className={
              outstandingCount > 0 ? toneStyles.rose.badge : toneStyles.slate.badge
            }
          >
            {outstandingCount} outstanding
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Pasien</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Sisa</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <EmptyState
                    title="Belum ada data"
                    description="Invoice yang dibuat akan muncul di tabel ini."
                  />
                </TableCell>
              </TableRow>
            ) : (
              invoices.map((invoice) => (
                <TableRow
                  key={invoice.id}
                  className="cursor-pointer"
                  onClick={() => void onSelectInvoice(invoice.id)}
                >
                  <TableCell className="font-medium">{invoice.number}</TableCell>
                  <TableCell>{invoice.patientName}</TableCell>
                  <TableCell>
                    <StatusBadge status={invoice.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {currency.format(invoice.total)}
                  </TableCell>
                  <TableCell className="text-right">
                    {currency.format(invoice.total - invoice.paid)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function ServicesTableCard({ services }: { services: ServiceItem[] }) {
  const sortedServices = [...services].sort((first, second) => {
    if (first.category === second.category) {
      return first.name.localeCompare(second.name);
    }

    return first.category.localeCompare(second.category);
  });
  const highestService = services.reduce<ServiceItem | null>((highest, service) => {
    if (!highest || service.price > highest.price) {
      return service;
    }

    return highest;
  }, null);

  return (
    <Card id="services" className="shadow-sm">
      <CardHeader className="border-b">
        <CardDescription>Katalog tarif</CardDescription>
        <CardTitle>Tarif layanan</CardTitle>
        <CardDescription>
          Data master layanan yang dipakai saat membuat invoice.
        </CardDescription>
        <CardAction>
          <Badge variant="outline" className={toneStyles.emerald.badge}>
            {services.length} layanan
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Kode</TableHead>
              <TableHead>Layanan</TableHead>
              <TableHead>Kategori</TableHead>
              <TableHead className="text-right">Tarif</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedServices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <EmptyState
                    title="Belum ada tarif layanan"
                    description="Tambahkan layanan pertama dari form di samping."
                  />
                </TableCell>
              </TableRow>
            ) : (
              sortedServices.map((service) => (
                <TableRow key={service.id}>
                  <TableCell className="font-medium">{service.code}</TableCell>
                  <TableCell>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{service.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Siap dipakai untuk item invoice
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={toneStyles.violet.badge}>
                      {service.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {currency.format(service.price)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
      {highestService && (
        <CardFooter className="border-t">
          <div className="flex w-full flex-col gap-1 text-sm md:flex-row md:items-center md:justify-between">
            <span className="text-muted-foreground">Tarif tertinggi</span>
            <span className="font-medium">
              {highestService.name} · {currency.format(highestService.price)}
            </span>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}

function AccountPanel({
  operator,
  onLogout,
}: {
  operator: OperatorProfile;
  onLogout: () => Promise<void>;
}) {
  return (
    <div className="flex items-center gap-2 px-1 py-1 text-[var(--sidebar-foreground)]">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Avatar>
          <AvatarFallback>{operator.initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{operator.name}</p>
          <p className="truncate text-xs text-[var(--sidebar-foreground)] opacity-70">
            {operator.role}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="size-8 shrink-0 rounded-lg text-[var(--sidebar-foreground)] opacity-75 hover:bg-[var(--sidebar-accent)] hover:opacity-100"
        aria-label="Logout"
        onClick={() => void onLogout()}
      >
        <LogOutIcon aria-hidden="true" />
      </Button>
    </div>
  );
}

function ProfileMenu({
  operator,
  onLogout,
}: {
  operator: OperatorProfile;
  onLogout: () => Promise<void>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-8 shrink-0 rounded-full"
          />
        }
      >
        <Avatar>
          <AvatarFallback>{operator.initials}</AvatarFallback>
        </Avatar>
        <span className="sr-only">Buka menu profil</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback>{operator.initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {operator.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {operator.role}
                </p>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <UserCircleIcon aria-hidden="true" />
            Profil saya
          </DropdownMenuItem>
          <DropdownMenuItem>
            <ShieldCheckIcon aria-hidden="true" />
            Hak akses
          </DropdownMenuItem>
          <DropdownMenuItem>
            <SettingsIcon aria-hidden="true" />
            Pengaturan akun
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={() => void onLogout()}>
            <LogOutIcon aria-hidden="true" />
            Logout
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const isDark = resolvedTheme === "dark";
  const toggleLabel = mounted && isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap";

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className={cn(
        "shrink-0 rounded-xl border bg-transparent shadow-none hover:bg-transparent sm:size-8",
        mounted && isDark
          ? "border-amber-400/30 text-amber-300 hover:text-amber-200"
          : "border-border text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:text-slate-100",
      )}
      disabled={!mounted}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={toggleLabel}
    >
      {mounted && isDark ? (
        <SunIcon aria-hidden="true" />
      ) : (
        <MoonIcon aria-hidden="true" />
      )}
      <span className="sr-only">{toggleLabel}</span>
    </Button>
  );
}

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
  tone = "blue",
  loading,
}: {
  label: string;
  value: string | number;
  description: string;
  icon: typeof ActivityIcon;
  tone?: ColorTone;
  loading: boolean;
}) {
  return (
    <Card
      size="sm"
      className="min-h-0 gap-0 py-0 shadow-sm transition-colors hover:bg-card/80"
    >
      <div className="flex min-w-0 items-center gap-3 p-3.5">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            toneStyles[tone].icon,
          )}
        >
          <Icon aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-muted-foreground">
            {label}
          </p>
          <p className="mt-0.5 truncate text-lg font-semibold leading-tight tracking-tight">
            {loading ? "..." : value}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
    </Card>
  );
}

function StatusBadge({ status }: { status: Invoice["status"] }) {
  if (status === "paid") {
    return (
      <Badge variant="outline" className={toneStyles.emerald.badge}>
        Lunas
      </Badge>
    );
  }

  if (status === "partial") {
    return (
      <Badge variant="outline" className={toneStyles.amber.badge}>
        Sebagian
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className={toneStyles.rose.badge}>
      {statusLabel[status]}
    </Badge>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/30 p-6 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function InvoicePrintSheet({
  invoice,
  remaining,
}: {
  invoice: Invoice;
  remaining: number;
}) {
  const items = invoice.items ?? [];
  const payments = invoice.payments ?? [];

  return (
    <div
      id="invoice-print-root"
      aria-hidden="true"
      className="pointer-events-none fixed -left-[9999px] top-0 box-border w-[210mm] bg-white p-10 text-[11pt] leading-normal text-black"
    >
      <header className="border-b-2 border-black pb-4">
        <p className="text-xs font-semibold uppercase tracking-wide">
          RS R.D. Kandou — SIK Billing
        </p>
        <h1 className="mt-2 text-2xl font-bold">Invoice tagihan</h1>
        <p className="mt-1 text-sm">{invoice.number}</p>
      </header>

      <section className="mt-5 grid gap-1 text-sm">
        <p>
          <span className="font-semibold">Pasien:</span> {invoice.patientName}
        </p>
        <p>
          <span className="font-semibold">Tanggal:</span>{" "}
          {formatDateTime(invoice.createdAt)}
        </p>
        <p>
          <span className="font-semibold">Status:</span>{" "}
          {statusLabel[invoice.status]}
        </p>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 border-b border-black pb-1 text-sm font-bold uppercase">
          Rincian layanan
        </h2>
        {items.length === 0 ? (
          <p className="text-sm text-neutral-600">Tidak ada rincian layanan.</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b border-black py-2 pr-2 text-left font-semibold">
                  Layanan
                </th>
                <th className="border-b border-black px-2 py-2 text-right font-semibold">
                  Qty
                </th>
                <th className="border-b border-black px-2 py-2 text-right font-semibold">
                  Harga
                </th>
                <th className="border-b border-black py-2 pl-2 text-right font-semibold">
                  Subtotal
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="border-b border-neutral-300 py-2 pr-2">
                    {item.serviceName}
                  </td>
                  <td className="border-b border-neutral-300 px-2 py-2 text-right">
                    {item.quantity}
                  </td>
                  <td className="border-b border-neutral-300 px-2 py-2 text-right">
                    {currency.format(item.unitPrice)}
                  </td>
                  <td className="border-b border-neutral-300 py-2 pl-2 text-right font-medium">
                    {currency.format(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-6 flex justify-end">
        <div className="min-w-[240px] space-y-1 text-sm">
          <div className="flex justify-between gap-8 border-b border-neutral-300 py-1">
            <span>Total tagihan</span>
            <span className="font-semibold">{currency.format(invoice.total)}</span>
          </div>
          <div className="flex justify-between gap-8 border-b border-neutral-300 py-1">
            <span>Sudah dibayar</span>
            <span className="font-semibold">{currency.format(invoice.paid)}</span>
          </div>
          <div className="flex justify-between gap-8 py-1 font-bold">
            <span>Sisa</span>
            <span>{currency.format(remaining)}</span>
          </div>
        </div>
      </section>

      {payments.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 border-b border-black pb-1 text-sm font-bold uppercase">
            Riwayat pembayaran
          </h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b border-black py-2 pr-2 text-left font-semibold">
                  Waktu
                </th>
                <th className="border-b border-black px-2 py-2 text-left font-semibold">
                  Metode
                </th>
                <th className="border-b border-black py-2 pl-2 text-right font-semibold">
                  Jumlah
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td className="border-b border-neutral-300 py-2 pr-2">
                    {formatDateTime(payment.paidAt)}
                  </td>
                  <td className="border-b border-neutral-300 px-2 py-2">
                    {paymentMethodLabel[payment.method] ?? payment.method}
                    {payment.reference ? ` · ${payment.reference}` : ""}
                  </td>
                  <td className="border-b border-neutral-300 py-2 pl-2 text-right font-medium">
                    {currency.format(payment.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="mt-10 border-t border-neutral-400 pt-3 text-center text-xs text-neutral-600">
        Dokumen ini dihasilkan dari sistem informasi billing. Tanda tangan dan stempel RS
        berlaku sesuai kebijakan rumah sakit.
      </footer>
    </div>
  );
}

function InvoiceDetail({
  invoice,
  paymentAmount,
  paymentMethod,
  setPaymentAmount,
  setPaymentMethod,
  onRecordPayment,
  onCreateXenditPayment,
}: {
  invoice: Invoice;
  paymentAmount: string;
  paymentMethod: string;
  setPaymentAmount: (value: string) => void;
  setPaymentMethod: (value: string) => void;
  onRecordPayment: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCreateXenditPayment: () => Promise<void>;
}) {
  const remaining = Math.max(invoice.total - invoice.paid, 0);
  const paidPercent =
    invoice.total > 0 ? Math.min((invoice.paid / invoice.total) * 100, 100) : 0;
  const parsedPaymentAmount = Number(paymentAmount);
  const canSubmitPayment =
    invoice.status !== "paid" &&
    parsedPaymentAmount > 0 &&
    parsedPaymentAmount <= remaining;

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl border bg-muted/20 p-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div
                  className={cn(
                    "flex size-9 items-center justify-center rounded-lg",
                    toneStyles.blue.icon,
                  )}
                >
                  <ReceiptTextIcon aria-hidden="true" />
                </div>
                <StatusBadge status={invoice.status} />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="print:hidden"
                onClick={() => window.print()}
              >
                <PrinterIcon data-icon="inline-start" aria-hidden="true" />
                Cetak invoice
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">Invoice</p>
            <h2 className="truncate text-2xl font-semibold tracking-tight">
              {invoice.number}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {invoice.patientName} · {formatDateTime(invoice.createdAt)}
            </p>
          </div>
          <div className="grid gap-2 rounded-xl border bg-background p-3 text-sm sm:grid-cols-3 md:min-w-80">
            <div>
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-semibold">{currency.format(invoice.total)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Terbayar</p>
              <p className="font-semibold">{currency.format(invoice.paid)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Sisa</p>
              <p className="font-semibold">{currency.format(remaining)}</p>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-4 text-sm">
            <span className="text-muted-foreground">Progress pembayaran</span>
            <span className="font-medium">{paidPercent.toFixed(0)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full", toneStyles.emerald.progress)}
              style={{ width: `${paidPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border p-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Rincian tagihan</p>
            <p className="text-sm text-muted-foreground">
              Komponen layanan yang dibebankan ke pasien.
            </p>
          </div>
          <Badge variant="outline" className={toneStyles.blue.badge}>
            {invoice.items?.length ?? 0} item
          </Badge>
        </div>

        {(invoice.items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            Belum ada rincian layanan pada invoice ini.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {(invoice.items ?? []).map((item) => (
              <div
                key={item.id}
                className="grid gap-3 rounded-xl border bg-background p-3 text-sm sm:grid-cols-[minmax(0,1fr)_64px_128px]"
              >
                <span className="truncate font-medium">{item.serviceName}</span>
                <span className="text-muted-foreground">{item.quantity}x</span>
                <span className="font-semibold sm:text-right">
                  {currency.format(item.subtotal)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border p-4">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Form pembayaran</p>
            <p className="text-sm text-muted-foreground">
              Catat nominal pembayaran sesuai metode yang digunakan pasien.
            </p>
          </div>
          <div
            className={cn(
              "flex size-9 items-center justify-center rounded-lg",
              toneStyles.emerald.icon,
            )}
          >
            <CreditCardIcon aria-hidden="true" />
          </div>
        </div>

        {invoice.status === "paid" ? (
          <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4">
            <CheckCircle2Icon
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-300"
            />
            <div>
              <p className="text-sm font-medium">Invoice sudah lunas</p>
              <p className="text-sm text-muted-foreground">
                Tidak ada sisa tagihan yang perlu dicatat.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={onRecordPayment} className="flex flex-col gap-4">
            <div className="grid gap-3 rounded-xl bg-muted/30 p-3 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Sisa tagihan</p>
                <p className="font-semibold">{currency.format(remaining)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Nominal input</p>
                <p className="font-semibold">
                  {currency.format(parsedPaymentAmount || 0)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Setelah bayar</p>
                <p className="font-semibold">
                  {currency.format(
                    Math.max(remaining - (parsedPaymentAmount || 0), 0),
                  )}
                </p>
              </div>
            </div>

            <FieldGroup>
              <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                <Field>
                  <FieldLabel htmlFor="payment-method">Metode</FieldLabel>
                  <NativeSelect
                    id="payment-method"
                    className="w-full"
                    value={paymentMethod}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                  >
                    <NativeSelectOption value="cash">Tunai</NativeSelectOption>
                    <NativeSelectOption value="bank_transfer">
                      Transfer bank
                    </NativeSelectOption>
                    <NativeSelectOption value="e_wallet">
                      E-wallet
                    </NativeSelectOption>
                    <NativeSelectOption value="insurance">
                      Asuransi
                    </NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor="payment-amount">Nominal</FieldLabel>
                  <Input
                    id="payment-amount"
                    type="number"
                    min="1"
                    max={remaining}
                    value={paymentAmount}
                    onChange={(event) => setPaymentAmount(event.target.value)}
                  />
                </Field>
                <div className="flex items-end">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={!canSubmitPayment}
                  >
                    <BanknoteIcon data-icon="inline-start" aria-hidden="true" />
                    Catat bayar
                  </Button>
                </div>
              </div>
            </FieldGroup>
          </form>
        )}

        {invoice.status !== "paid" && (
          <div className="mt-4 rounded-xl border bg-muted/20 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Payment gateway Xendit</p>
                <p className="text-sm text-muted-foreground">
                  Buat payment link untuk pembayaran online dan sinkronkan status lewat webhook.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={() => void onCreateXenditPayment()}>
                <CreditCardIcon data-icon="inline-start" aria-hidden="true" />
                Buat link bayar
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border p-4">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Riwayat pembayaran</p>
            <p className="text-sm text-muted-foreground">
              Log transaksi yang sudah dicatat untuk invoice ini.
            </p>
          </div>
          <Badge variant="outline" className={toneStyles.emerald.badge}>
            {invoice.payments?.length ?? 0} transaksi
          </Badge>
        </div>
        {(invoice.payments ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            Belum ada pembayaran.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {invoice.payments?.map((payment) => (
              <div
                key={payment.id}
                className="grid gap-3 rounded-xl border bg-background p-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {paymentMethodLabel[payment.method] ?? payment.method}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {formatDateTime(payment.paidAt)}
                    {payment.reference ? ` · ${payment.reference}` : ""}
                  </p>
                </div>
                <strong className="sm:text-right">
                  {currency.format(payment.amount)}
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <InvoicePrintSheet invoice={invoice} remaining={remaining} />
    </div>
  );
}

function ServiceFormCard({
  serviceForm,
  setServiceForm,
  onCreateService,
}: {
  serviceForm: ServiceForm;
  setServiceForm: (value: ServiceForm) => void;
  onCreateService: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const canSubmitService =
    serviceForm.code.trim() !== "" &&
    serviceForm.name.trim() !== "" &&
    Number(serviceForm.price) > 0;

  return (
    <Card className="shadow-sm xl:sticky xl:top-24 xl:self-start">
      <CardHeader className="border-b">
        <CardDescription>Data master</CardDescription>
        <CardTitle>Tambah layanan</CardTitle>
        <CardDescription>
          Tarif layanan akan dipakai saat menyusun invoice pasien.
        </CardDescription>
        <CardAction>
          <Badge
            variant="outline"
            className={
              canSubmitService ? toneStyles.emerald.badge : toneStyles.slate.badge
            }
          >
            {canSubmitService ? "Siap simpan" : "Draft"}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={onCreateService} className="flex flex-col gap-5">
          <FieldGroup>
            <div className="grid gap-3 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="service-code">Kode layanan</FieldLabel>
                <Input
                  id="service-code"
                  placeholder="LAB-001"
                  value={serviceForm.code}
                  onChange={(event) =>
                    setServiceForm({ ...serviceForm, code: event.target.value })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="service-category">Kategori</FieldLabel>
                <NativeSelect
                  id="service-category"
                  className="w-full"
                  value={serviceForm.category}
                  onChange={(event) =>
                    setServiceForm({
                      ...serviceForm,
                      category: event.target.value,
                    })
                  }
                >
                  <NativeSelectOption>Konsultasi</NativeSelectOption>
                  <NativeSelectOption>Laboratorium</NativeSelectOption>
                  <NativeSelectOption>Farmasi</NativeSelectOption>
                  <NativeSelectOption>Tindakan</NativeSelectOption>
                  <NativeSelectOption>Rawat Inap</NativeSelectOption>
                </NativeSelect>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="service-name">Nama layanan</FieldLabel>
              <Input
                id="service-name"
                placeholder="Nama layanan rumah sakit"
                value={serviceForm.name}
                onChange={(event) =>
                  setServiceForm({ ...serviceForm, name: event.target.value })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="service-price">Tarif</FieldLabel>
              <Input
                id="service-price"
                type="number"
                min="0"
                placeholder="0"
                value={serviceForm.price}
                onChange={(event) =>
                  setServiceForm({
                    ...serviceForm,
                    price: event.target.value,
                  })
                }
              />
            </Field>
          </FieldGroup>

          <div className="rounded-xl border bg-muted/30 p-4">
            <p className="text-sm font-medium">
              {serviceForm.name || "Nama layanan belum diisi"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {serviceForm.code || "Kode layanan"} · {serviceForm.category} ·{" "}
              {currency.format(Number(serviceForm.price) || 0)}
            </p>
          </div>

          <Button type="submit" size="lg" disabled={!canSubmitService}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Simpan layanan
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
