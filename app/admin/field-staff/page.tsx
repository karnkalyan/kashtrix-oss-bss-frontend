"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { FieldStaffMap } from "@/components/dashboard/field-staff-map";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Cpu,
  FileText,
  Fingerprint,
  LogIn,
  LogOut,
  MapPin,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCalendarSystem } from "@/contexts/CalendarSystemContext";
import { toast } from "react-hot-toast";

interface StaffMember {
  id: number;
  name: string;
  email: string;
  status?: string;
  role?: { name?: string } | string;
  department?: { name?: string } | string;
  branch?: { name?: string } | null;
  lastLogin?: string | null;
}

export default function FieldStaffGPSPage() {
  const { user } = useAuth();
  const { formatDate, formatTime, formatDateTime, system } = useCalendarSystem();
  const [activeTab, setActiveTab] = useState("live-map");
  const [staffDirectory, setStaffDirectory] = useState<StaffMember[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffQuery, setStaffQuery] = useState("");
  const [checkedInAt, setCheckedInAt] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [dutyLocation, setDutyLocation] = useState<string | null>(null);
  const [serverIpHint, setServerIpHint] = useState("192.168.1.10");

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(`kashtrix-staff-checkin:${user?.id || "me"}`);
      if (saved) setCheckedInAt(saved);
    }
  }, [user?.id]);

  const loadDirectory = async () => {
    setLoadingStaff(true);
    try {
      const res = await apiRequest<any>("/users?limit=200", { suppressToast: true });
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : Array.isArray(res?.users) ? res.users : [];
      setStaffDirectory(list);
    } catch {
      setStaffDirectory([]);
    } finally {
      setLoadingStaff(false);
    }
  };

  useEffect(() => {
    void loadDirectory();
  }, []);

  const handleToggleDutyCheckIn = () => {
    const storageKey = `kashtrix-staff-checkin:${user?.id || "me"}`;
    if (checkedInAt) {
      window.localStorage.removeItem(storageKey);
      setCheckedInAt(null);
      setDutyLocation(null);
      toast.success("Checked out from duty");
      return;
    }
    const ts = new Date().toISOString();
    window.localStorage.setItem(storageKey, ts);
    setCheckedInAt(ts);
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setDutyLocation(`${lat.toFixed(5)}, ${lng.toFixed(5)} (±${Math.round(pos.coords.accuracy)}m)`);
          try {
            await apiRequest("/gps/submit", {
              method: "POST",
              body: JSON.stringify({ latitude: lat, longitude: lng, accuracy: pos.coords.accuracy }),
              suppressToast: true,
            });
          } catch {}
        },
        () => setDutyLocation("Location permission not granted"),
        { timeout: 6000 }
      );
    }
    toast.success("Checked in for duty");
  };

  const workedLabel = (() => {
    if (!checkedInAt) return "0h 0m";
    const mins = Math.max(0, Math.floor((now.getTime() - new Date(checkedInAt).getTime()) / 60000));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
  })();

  const filteredDirectory = staffDirectory.filter((s) => {
    const q = staffQuery.trim().toLowerCase();
    if (!q) return true;
    const roleStr = typeof s.role === "string" ? s.role : s.role?.name || "";
    const deptStr = typeof s.department === "string" ? s.department : s.department?.name || "";
    return (
      String(s.name || "").toLowerCase().includes(q) ||
      String(s.email || "").toLowerCase().includes(q) ||
      roleStr.toLowerCase().includes(q) ||
      deptStr.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Operations & Live GPS Hub"
        description="Field staff live GPS & route playback, duty check-in, staff roster, attendance & biometric machine setup"
        actions={
          <Badge variant="outline" className="text-xs gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-primary" />
            {formatDate(now, { pretty: true })} ({system})
          </Badge>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/60 p-1">
          <TabsTrigger value="live-map" className="text-xs gap-1.5">
            <MapPin className="h-3.5 w-3.5" /> Live Map &amp; Playback
          </TabsTrigger>
          <TabsTrigger value="my-day" className="text-xs gap-1.5">
            <Clock className="h-3.5 w-3.5" /> My Day
          </TabsTrigger>
          <TabsTrigger value="staff-details" className="text-xs gap-1.5">
            <Users className="h-3.5 w-3.5" /> Staff Details ({staffDirectory.length})
          </TabsTrigger>
          <TabsTrigger value="attendance" className="text-xs gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" /> Attendance &amp; Leaves
          </TabsTrigger>
          <TabsTrigger value="machines" className="text-xs gap-1.5">
            <Fingerprint className="h-3.5 w-3.5" /> Biometric Machines
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: Live GPS Map & Route Playback */}
        <TabsContent value="live-map" className="mt-0">
          <FieldStaffMap />
        </TabsContent>

        {/* TAB 2: My Day (Check-in / Check-out + Duty Status — matching reference HRM My Day) */}
        <TabsContent value="my-day" className="mt-0">
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardContent className="p-6 flex flex-col items-center text-center space-y-5">
                <div>
                  <div className="font-mono text-4xl font-bold tracking-tight tabular-nums">
                    {formatTime(now)}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">
                    {formatDate(now, { pretty: true })} ({system})
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleDutyCheckIn}
                  className={`h-36 w-36 rounded-full flex flex-col items-center justify-center text-white font-semibold shadow-xl transition-transform active:scale-95 cursor-pointer ${
                    checkedInAt
                      ? "bg-gradient-to-br from-rose-500 to-red-600 shadow-rose-500/30"
                      : "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/30"
                  }`}
                >
                  {checkedInAt ? <LogOut className="h-7 w-7 mb-1" /> : <LogIn className="h-7 w-7 mb-1" />}
                  <span className="text-base font-bold">{checkedInAt ? "Check Out" : "Check In"}</span>
                  <span className="text-[11px] opacity-90 mt-0.5">
                    {checkedInAt ? `In since ${formatTime(checkedInAt)}` : "Start Duty Shift"}
                  </span>
                </button>

                <div className="grid grid-cols-3 gap-3 w-full pt-2">
                  <div className="rounded-xl border bg-muted/20 p-3 text-left">
                    <div className="text-[11px] text-muted-foreground">Worked today</div>
                    <div className="text-base font-bold font-mono mt-0.5">{workedLabel}</div>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-3 text-left">
                    <div className="text-[11px] text-muted-foreground">Today status</div>
                    <div className="mt-1">
                      <Badge variant="outline" className={checkedInAt ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" : "text-muted-foreground"}>
                        {checkedInAt ? "Present · On Duty" : "Not Checked In"}
                      </Badge>
                    </div>
                  </div>
                  <div className="rounded-xl border bg-muted/20 p-3 text-left">
                    <div className="text-[11px] text-muted-foreground">Location</div>
                    <div className="text-xs font-medium mt-1 truncate" title={dutyLocation || ""}>
                      {checkedInAt ? (dutyLocation || "Shared while on duty") : "Idle"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="lg:col-span-5 space-y-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" /> Active Profile
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Staff Member</span>
                    <span className="font-semibold">{user?.name || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Role</span>
                    <span className="font-medium">{typeof user?.role === "string" ? user.role : user?.role?.name || "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-mono">{user?.email || "—"}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-emerald-500" /> Leave &amp; Expense Summary
                  </CardTitle>
                  <CardDescription className="text-xs">Connect HRM / payroll policies in System Settings to track leave balances and expense claims.</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border p-3 bg-muted/20">
                    <div className="text-muted-foreground">Annual Leave</div>
                    <div className="text-lg font-bold mt-1">Policy Active</div>
                  </div>
                  <div className="rounded-lg border p-3 bg-muted/20">
                    <div className="text-muted-foreground">Expense Claims</div>
                    <div className="text-lg font-bold mt-1 flex items-center gap-1"><Receipt className="h-4 w-4 text-primary" /> 0 Pending</div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* TAB 3: Complete Staff Directory */}
        <TabsContent value="staff-details" className="mt-0">
          <Card>
            <CardHeader className="p-4 border-b flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="text-sm font-semibold">Team &amp; Field Staff Directory</CardTitle>
                <CardDescription className="text-xs">All registered ISP users, roles, departments, branches, and last activity</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-64">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={staffQuery}
                    onChange={(e) => setStaffQuery(e.target.value)}
                    placeholder="Search staff, role, department…"
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => void loadDirectory()} disabled={loadingStaff}>
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingStaff ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Login</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDirectory.length > 0 ? (
                    filteredDirectory.map((s) => {
                      const roleStr = typeof s.role === "string" ? s.role : s.role?.name || "—";
                      const deptStr = typeof s.department === "string" ? s.department : s.department?.name || "—";
                      return (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium text-xs">{s.name}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{s.email}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{roleStr}</Badge></TableCell>
                          <TableCell className="text-xs">{deptStr}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{s.branch?.name || "Head Office"}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={String(s.status || "active").toLowerCase() === "active" ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-[10px]" : "text-[10px]"}>
                              {s.status || "active"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {s.lastLogin ? formatDateTime(s.lastLogin) : "Never"}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-xs text-muted-foreground">
                        {loadingStaff ? "Loading staff directory…" : "No staff members found."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: Attendance & Leaves */}
        <TabsContent value="attendance" className="mt-0">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Daily Attendance Log</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-2">
                <p>Attendance logs automatically sync from Staff My Day check-ins, Mobile GPS punches, and connected ZKTeco/Hikvision biometric machines.</p>
                {checkedInAt ? (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-700 dark:text-emerald-300">
                    Your current session started at <strong>{formatTime(checkedInAt)}</strong> ({workedLabel} elapsed).
                  </div>
                ) : (
                  <div className="rounded-lg border p-2.5">No check-in recorded yet today. Use the <strong>My Day</strong> tab to check in.</div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4 text-indigo-500" /> Leave Requests &amp; Holidays</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Calendar-aware ({system}) shift holidays and leave approvals sync with your active ISP calendar settings.
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><Wallet className="h-4 w-4 text-amber-500" /> Payroll &amp; Claims</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Field fuel, fiber splicing, and travel claims link directly to branch expenses and monthly payslips.
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 5: Biometric Machines (ZKTeco / Hikvision Setup — matching reference HRM Machines) */}
        <TabsContent value="machines" className="mt-0">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" /> ZKTeco Cloud / ADMS Setup
                </CardTitle>
                <CardDescription className="text-xs">Connect office or branch ZKTeco biometric terminals for automatic attendance sync</CardDescription>
              </CardHeader>
              <CardContent className="text-xs space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">This server&apos;s address on your office network</label>
                  <Input value={serverIpHint} onChange={(e) => setServerIpHint(e.target.value)} className="h-8 font-mono text-xs max-w-xs" />
                </div>
                <ol className="list-decimal pl-4 space-y-1.5 text-muted-foreground">
                  <li>On the machine open <strong>Menu → Comm. → Cloud Server Setting</strong> (or <strong>ADMS</strong>).</li>
                  <li>Set Server Address to <code className="rounded bg-muted px-1 py-0.5 text-foreground">{serverIpHint}</code>, port <code className="rounded bg-muted px-1 py-0.5 text-foreground">3200</code>, HTTPS off.</li>
                  <li>Set machine timezone to your configured ISP timezone (e.g. Nepal +05:45).</li>
                  <li>New machines calling in appear for approval and automatically map staff scans by punch number.</li>
                </ol>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Fingerprint className="h-4 w-4 text-sky-500" /> Hikvision HTTP Listening Setup
                </CardTitle>
                <CardDescription className="text-xs">Push real-time access-control events from Hikvision terminals</CardDescription>
              </CardHeader>
              <CardContent className="text-xs space-y-2">
                <ol className="list-decimal pl-4 space-y-1.5 text-muted-foreground">
                  <li>Open the Hikvision terminal web UI → <strong>Configuration → Network → Advanced → HTTP Listening</strong>.</li>
                  <li>Destination IP: <code className="rounded bg-muted px-1 py-0.5 text-foreground">{serverIpHint}</code>, Port: <code className="rounded bg-muted px-1 py-0.5 text-foreground">3200</code>, Protocol: HTTP.</li>
                  <li>URL path: <code className="rounded bg-muted px-1 py-0.5 text-foreground">/api/gps/attendance-hook</code>.</li>
                  <li>Align terminal time zone with your Kashtrix System Settings timezone so scans match exact shift hours.</li>
                </ol>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
