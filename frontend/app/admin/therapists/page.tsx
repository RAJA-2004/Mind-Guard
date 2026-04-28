'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Search,
  MoreHorizontal,
  Trash2,
  Edit,
  Eye,
  Ban,
  AlertCircle,
  CheckCircle,
  ShieldCheck,
  Users,
  Clock,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { apiUrl } from '@/lib/config';

interface Doctor {
  _id: string;
  username: string;
  email: string;
  specialty?: string;
  patients?: number;
  status: string;
  createdAt: string;
  lastActive?: string;
  avatarUrl?: string;
  hospital?: string;
  licenseNumber?: string;
  address?: string;
}

type StatusKind = 'active' | 'pending' | 'suspended';

const getToken = () =>
  (typeof window !== 'undefined' &&
    (localStorage.getItem('token') ||
      localStorage.getItem('mindguard_token') ||
      sessionStorage.getItem('token'))) ||
  null;

const STATUS_STYLES: Record<
  StatusKind,
  { label: string; dot: string; chip: string; ring: string }
> = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.2)]',
    chip: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    ring: 'ring-emerald-500/40',
  },
  pending: {
    label: 'Pending',
    dot: 'bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.2)]',
    chip: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    ring: 'ring-amber-500/40',
  },
  suspended: {
    label: 'Suspended',
    dot: 'bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.2)]',
    chip: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    ring: 'ring-rose-500/40',
  },
};

function StatusBadge({ status }: { status: string }) {
  const kind = (status?.toLowerCase() as StatusKind) || 'pending';
  const style = STATUS_STYLES[kind] || STATUS_STYLES.pending;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${style.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  gradient,
  iconBg,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  gradient: string;
  iconBg: string;
}) {
  return (
    <Card className="relative overflow-hidden border-border/50 bg-gradient-to-br from-card to-card/60 backdrop-blur-sm transition-all hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-0.5">
      <div
        className={`absolute inset-0 opacity-[0.07] ${gradient} pointer-events-none`}
      />
      <CardContent className="relative flex items-center justify-between p-5">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="text-3xl font-bold tracking-tight">{value}</p>
        </div>
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconBg} shadow-sm`}
        >
          <Icon className="h-6 w-6" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function TherapistsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [doctorToDelete, setDoctorToDelete] = useState<Doctor | null>(null);

  const [showSuspendDialog, setShowSuspendDialog] = useState(false);
  const [doctorToSuspend, setDoctorToSuspend] = useState<Doctor | null>(null);

  const [showActivateDialog, setShowActivateDialog] = useState(false);
  const [doctorToActivate, setDoctorToActivate] = useState<Doctor | null>(null);

  const [showViewDialog, setShowViewDialog] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);

  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<Doctor>>({});

  const { toast } = useToast();

  useEffect(() => {
    fetchDoctors();
  }, []);

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const token = getToken();
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-auth-token'] = token;
      }

      const response = await fetch(`${apiUrl}/api/test/doctors`, { headers });
      if (!response.ok) {
        throw new Error(`Failed to fetch doctors: ${response.status}`);
      }
      const data = await response.json();
      const doctorsData: any[] = Array.isArray(data) ? data : [data];

      const transformed: Doctor[] = doctorsData.map((doctor: any) => {
        const createdDate =
          doctor.createdAt && doctor.createdAt.$date
            ? doctor.createdAt.$date
            : doctor.createdAt || new Date().toISOString();

        return {
          _id:
            doctor._id && doctor._id.$oid
              ? doctor._id.$oid
              : doctor._id || '',
          username: doctor.fullname || doctor.email || '',
          email: doctor.email || '',
          specialty: doctor.specialization || '',
          patients: doctor.patientExperience || 0,
          status:
            doctor.status ||
            (doctor.verified === true
              ? 'active'
              : doctor.verified === false
              ? 'pending'
              : 'active'),
          createdAt: createdDate,
          lastActive: doctor.lastActive || 'Unknown',
          avatarUrl: doctor.avatarUrl || undefined,
          hospital: doctor.hospital || '',
          licenseNumber: doctor.licenseNumber || '',
          address: doctor.address
            ? `${doctor.address.street || ''}, ${doctor.address.city || ''}, ${
                doctor.address.country || ''
              }`
            : '',
        };
      });

      setDoctors(transformed);
      setError(null);
    } catch (err: any) {
      console.error('Error processing doctors data:', err);
      setError(err.message || 'Failed to fetch doctors');
      toast({
        title: 'Error',
        description: err.message || 'Failed to fetch doctors',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const requireAdminToken = () => {
    const token = getToken();
    if (!token) {
      toast({
        title: 'Authentication Required',
        description: 'Please log in as admin to perform this action.',
        variant: 'destructive',
      });
      return null;
    }
    return token;
  };

  const activateDoctor = async () => {
    if (!doctorToActivate) return;
    const token = requireAdminToken();
    if (!token) return;

    try {
      const response = await fetch(
        `${apiUrl}/api/user/activate/${doctorToActivate._id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-auth-token': token,
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        toast({
          title: 'Access Denied',
          description: "You don't have admin privileges.",
          variant: 'destructive',
        });
        return;
      }
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Unknown error' }));
        throw new Error(
          errorData.error || errorData.message || 'Failed to activate therapist'
        );
      }

      const result = await response.json();
      setDoctors((prev) =>
        prev.map((d) =>
          d._id === doctorToActivate._id
            ? { ...d, status: result.user?.status || 'active' }
            : d
        )
      );

      toast({
        title: 'Therapist Activated',
        description: `${doctorToActivate.username} is now active.`,
      });
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to activate therapist',
        variant: 'destructive',
      });
    } finally {
      setShowActivateDialog(false);
      setDoctorToActivate(null);
    }
  };

  const suspendDoctor = async () => {
    if (!doctorToSuspend) return;
    const token = requireAdminToken();
    if (!token) return;

    try {
      const response = await fetch(
        `${apiUrl}/api/user/suspend/${doctorToSuspend._id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-auth-token': token,
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        toast({
          title: 'Access Denied',
          description: "You don't have admin privileges.",
          variant: 'destructive',
        });
        return;
      }
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Unknown error' }));
        throw new Error(
          errorData.error ||
            errorData.message ||
            'Failed to update therapist status'
        );
      }

      const result = await response.json();
      setDoctors((prev) =>
        prev.map((d) =>
          d._id === doctorToSuspend._id
            ? { ...d, status: result.user.status }
            : d
        )
      );

      toast({
        title: 'Success',
        description:
          result.message ||
          `Therapist ${
            result.user.status === 'suspended' ? 'suspended' : 'activated'
          } successfully`,
      });
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to update therapist status',
        variant: 'destructive',
      });
    } finally {
      setShowSuspendDialog(false);
      setDoctorToSuspend(null);
    }
  };

  const deleteDoctor = async () => {
    if (!doctorToDelete) return;
    const token = requireAdminToken();
    if (!token) return;

    try {
      const response = await fetch(
        `${apiUrl}/api/user/delete/${doctorToDelete._id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth-token': token,
          },
        }
      );

      if (response.status === 401 || response.status === 403) {
        toast({
          title: 'Access Denied',
          description: "You don't have admin privileges.",
          variant: 'destructive',
        });
        return;
      }
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Unknown error' }));
        throw new Error(
          errorData.error || errorData.message || 'Failed to delete therapist'
        );
      }

      setDoctors((prev) => prev.filter((d) => d._id !== doctorToDelete._id));
      toast({
        title: 'Therapist Deleted',
        description: `${doctorToDelete.username} has been removed.`,
      });
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to delete therapist',
        variant: 'destructive',
      });
    } finally {
      setShowDeleteDialog(false);
      setDoctorToDelete(null);
    }
  };

  const viewProfile = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setShowViewDialog(true);
  };

  const openEditDialog = (doctor: Doctor) => {
    setEditingDoctor(doctor);
    setEditFormData({
      username: doctor.username,
      email: doctor.email,
      specialty: doctor.specialty,
      hospital: doctor.hospital,
      licenseNumber: doctor.licenseNumber,
      address: doctor.address,
    });
    setShowEditDialog(true);
  };

  const saveEdit = async () => {
    if (!editingDoctor) return;
    const token = requireAdminToken();
    if (!token) return;

    try {
      const response = await fetch(
        `${apiUrl}/api/user/update/${editingDoctor._id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-auth-token': token,
          },
          body: JSON.stringify(editFormData),
        }
      );

      if (response.status === 401 || response.status === 403) {
        toast({
          title: 'Access Denied',
          description: "You don't have admin privileges.",
          variant: 'destructive',
        });
        return;
      }
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Unknown error' }));
        throw new Error(
          errorData.error || errorData.message || 'Failed to update therapist'
        );
      }

      const result = await response.json();
      setDoctors((prev) =>
        prev.map((d) =>
          d._id === editingDoctor._id ? { ...d, ...result.user } : d
        )
      );

      toast({
        title: 'Success',
        description: 'Therapist updated successfully',
      });

      setShowEditDialog(false);
      setEditingDoctor(null);
      setEditFormData({});
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to update therapist',
        variant: 'destructive',
      });
    }
  };

  const filteredDoctors = useMemo(() => {
    return doctors.filter((doctor) => {
      const matchesSearch =
        doctor.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doctor.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (doctor.specialty &&
          doctor.specialty.toLowerCase().includes(searchTerm.toLowerCase()));

      if (activeTab === 'all') return matchesSearch;
      return matchesSearch && doctor.status === activeTab;
    });
  }, [doctors, searchTerm, activeTab]);

  const stats = useMemo(() => {
    return {
      total: doctors.length,
      active: doctors.filter((d) => d.status === 'active').length,
      pending: doctors.filter((d) => d.status === 'pending').length,
      suspended: doctors.filter((d) => d.status === 'suspended').length,
    };
  }, [doctors]);

  const renderTable = (emptyMessage: string) => (
    <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm shadow-sm">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="border-border/50 hover:bg-transparent">
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Therapist
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Specialty
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Patients
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Status
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Joined
              </TableHead>
              <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDoctors.length > 0 ? (
              filteredDoctors.map((doctor) => {
                const kind =
                  (doctor.status?.toLowerCase() as StatusKind) || 'pending';
                const ringStyle = STATUS_STYLES[kind]?.ring || '';
                return (
                  <TableRow
                    key={doctor._id}
                    className="group border-border/40 transition-colors hover:bg-muted/40"
                  >
                    <TableCell className="py-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          className={`h-10 w-10 ring-2 ring-offset-2 ring-offset-background transition-all ${ringStyle}`}
                        >
                          <AvatarImage
                            src={doctor.avatarUrl}
                            alt={doctor.username}
                          />
                          <AvatarFallback className="bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground font-semibold">
                            {doctor.username.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="font-semibold leading-tight">
                            {doctor.username}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {doctor.email}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm font-medium text-foreground/80">
                        {doctor.specialty || 'General'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center justify-center rounded-md bg-muted px-2 py-0.5 text-sm font-medium tabular-nums">
                        {doctor.patients || 0}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={doctor.status} />
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {new Date(doctor.createdAt).toLocaleDateString(
                          undefined,
                          {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          }
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="opacity-60 transition-opacity group-hover:opacity-100"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => viewProfile(doctor)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Profile
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => openEditDialog(doctor)}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />

                          {doctor.status === 'pending' && (
                            <DropdownMenuItem
                              className="text-emerald-600 focus:text-emerald-700 focus:bg-emerald-500/10 dark:text-emerald-400"
                              onClick={() => {
                                setDoctorToActivate(doctor);
                                setShowActivateDialog(true);
                              }}
                            >
                              <ShieldCheck className="mr-2 h-4 w-4" />
                              Approve & Activate
                            </DropdownMenuItem>
                          )}

                          {doctor.status === 'suspended' && (
                            <DropdownMenuItem
                              className="text-emerald-600 focus:text-emerald-700 focus:bg-emerald-500/10 dark:text-emerald-400"
                              onClick={() => {
                                setDoctorToActivate(doctor);
                                setShowActivateDialog(true);
                              }}
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Activate
                            </DropdownMenuItem>
                          )}

                          {doctor.status !== 'suspended' && (
                            <DropdownMenuItem
                              onClick={() => {
                                setDoctorToSuspend(doctor);
                                setShowSuspendDialog(true);
                              }}
                            >
                              <Ban className="mr-2 h-4 w-4" />
                              Suspend
                            </DropdownMenuItem>
                          )}

                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive focus:bg-destructive/10"
                            onClick={() => {
                              setDoctorToDelete(doctor);
                              setShowDeleteDialog(true);
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Users className="h-8 w-8 opacity-40" />
                    <p className="text-sm">{emptyMessage}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="mt-4 text-sm text-muted-foreground">
          Loading therapists...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <p className="text-destructive text-lg font-medium">{error}</p>
        <Button variant="outline" onClick={fetchDoctors}>
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Premium gradient header */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-sm">
        <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/20">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                Therapist Management
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Approve, manage, and monitor your platform&apos;s clinicians.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="bg-background/50 backdrop-blur"
              onClick={fetchDoctors}
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Premium stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="Total Therapists"
          value={stats.total}
          gradient="bg-gradient-to-br from-primary to-primary/40"
          iconBg="bg-primary/15 text-primary"
        />
        <StatCard
          icon={UserCheck}
          label="Active"
          value={stats.active}
          gradient="bg-gradient-to-br from-emerald-500 to-emerald-300"
          iconBg="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          icon={Clock}
          label="Pending Approval"
          value={stats.pending}
          gradient="bg-gradient-to-br from-amber-500 to-amber-300"
          iconBg="bg-amber-500/15 text-amber-600 dark:text-amber-400"
        />
        <StatCard
          icon={Ban}
          label="Suspended"
          value={stats.suspended}
          gradient="bg-gradient-to-br from-rose-500 to-rose-300"
          iconBg="bg-rose-500/15 text-rose-600 dark:text-rose-400"
        />
      </div>

      <Tabs
        defaultValue="all"
        className="space-y-4"
        onValueChange={setActiveTab}
      >
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <TabsList className="bg-muted/60 backdrop-blur-sm p-1 h-auto">
            <TabsTrigger value="all" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
              All Therapists
            </TabsTrigger>
            <TabsTrigger value="active" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
              Active
              {stats.active > 0 && (
                <span className="ml-2 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {stats.active}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="pending" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
              Pending
              {stats.pending > 0 && (
                <span className="ml-2 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  {stats.pending}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="suspended" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
              Suspended
              {stats.suspended > 0 && (
                <span className="ml-2 rounded-full bg-rose-500/15 px-1.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                  {stats.suspended}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search therapists..."
              className="w-full sm:w-[280px] pl-9 bg-card/60 backdrop-blur"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <TabsContent value="all" className="space-y-4 mt-2">
          {renderTable('No therapists found')}
        </TabsContent>
        <TabsContent value="active" className="space-y-4 mt-2">
          {renderTable('No active therapists found')}
        </TabsContent>
        <TabsContent value="pending" className="space-y-4 mt-2">
          {renderTable('No pending therapists found')}
        </TabsContent>
        <TabsContent value="suspended" className="space-y-4 mt-2">
          {renderTable('No suspended therapists found')}
        </TabsContent>
      </Tabs>

      {/* Activate / Approve Dialog */}
      <Dialog open={showActivateDialog} onOpenChange={setShowActivateDialog}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>
                  {doctorToActivate?.status === 'pending'
                    ? 'Approve Therapist'
                    : 'Activate Therapist'}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  {doctorToActivate?.status === 'pending'
                    ? 'This therapist will gain full access to the platform and become visible to patients.'
                    : 'This therapist will be reactivated and regain access to the platform.'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {doctorToActivate && (
            <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/40 p-3">
              <Avatar className="ring-2 ring-emerald-500/30">
                <AvatarImage
                  src={doctorToActivate.avatarUrl}
                  alt={doctorToActivate.username}
                />
                <AvatarFallback className="bg-gradient-to-br from-emerald-500 to-emerald-300 text-white font-semibold">
                  {doctorToActivate.username.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <span className="font-medium">
                  {doctorToActivate.username}
                </span>
                <span className="text-xs text-muted-foreground">
                  {doctorToActivate.email}
                </span>
                {doctorToActivate.specialty && (
                  <span className="text-xs text-muted-foreground">
                    {doctorToActivate.specialty}
                  </span>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowActivateDialog(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={activateDoctor}
            >
              {doctorToActivate?.status === 'pending'
                ? 'Approve & Activate'
                : 'Activate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend Dialog */}
      <Dialog open={showSuspendDialog} onOpenChange={setShowSuspendDialog}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <Ban className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>Suspend Therapist</DialogTitle>
                <DialogDescription className="mt-1">
                  This therapist will lose access to the platform until
                  reactivated.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {doctorToSuspend && (
            <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/40 p-3">
              <Avatar className="ring-2 ring-rose-500/30">
                <AvatarImage
                  src={doctorToSuspend.avatarUrl}
                  alt={doctorToSuspend.username}
                />
                <AvatarFallback className="bg-gradient-to-br from-rose-500 to-rose-300 text-white font-semibold">
                  {doctorToSuspend.username.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <span className="font-medium">{doctorToSuspend.username}</span>
                <span className="text-xs text-muted-foreground">
                  {doctorToSuspend.email}
                </span>
                {doctorToSuspend.specialty && (
                  <span className="text-xs text-muted-foreground">
                    {doctorToSuspend.specialty}
                  </span>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowSuspendDialog(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={suspendDoctor}>
              Suspend
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>Delete Therapist</DialogTitle>
                <DialogDescription className="mt-1">
                  This action is permanent and cannot be undone.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {doctorToDelete && (
            <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <Avatar className="ring-2 ring-destructive/30">
                <AvatarImage
                  src={doctorToDelete.avatarUrl}
                  alt={doctorToDelete.username}
                />
                <AvatarFallback className="bg-gradient-to-br from-destructive to-destructive/60 text-white font-semibold">
                  {doctorToDelete.username.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <span className="font-medium">{doctorToDelete.username}</span>
                <span className="text-xs text-muted-foreground">
                  {doctorToDelete.email}
                </span>
                {doctorToDelete.specialty && (
                  <span className="text-xs text-muted-foreground">
                    {doctorToDelete.specialty}
                  </span>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={deleteDoctor}>
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Profile Dialog */}
      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Therapist Profile</DialogTitle>
            <DialogDescription>
              View detailed information about this therapist
            </DialogDescription>
          </DialogHeader>
          {selectedDoctor && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 rounded-xl border border-border/60 bg-gradient-to-br from-card to-muted/30 p-4">
                <Avatar className="h-20 w-20 ring-4 ring-primary/20">
                  <AvatarImage
                    src={selectedDoctor.avatarUrl}
                    alt={selectedDoctor.username}
                  />
                  <AvatarFallback className="text-2xl bg-gradient-to-br from-primary to-primary/50 text-primary-foreground font-semibold">
                    {selectedDoctor.username.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col gap-1">
                  <h3 className="text-2xl font-semibold">
                    {selectedDoctor.username}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {selectedDoctor.email}
                  </p>
                  <StatusBadge status={selectedDoctor.status} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1 rounded-lg border border-border/50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Specialty
                  </p>
                  <p className="text-sm font-medium">
                    {selectedDoctor.specialty || 'Not specified'}
                  </p>
                </div>
                <div className="space-y-1 rounded-lg border border-border/50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Total Patients
                  </p>
                  <p className="text-sm font-medium">
                    {selectedDoctor.patients || 0}
                  </p>
                </div>
                <div className="space-y-1 rounded-lg border border-border/50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Joined
                  </p>
                  <p className="text-sm font-medium">
                    {new Date(selectedDoctor.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {selectedDoctor.licenseNumber && (
                  <div className="space-y-1 rounded-lg border border-border/50 p-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      License
                    </p>
                    <p className="text-sm font-medium">
                      {selectedDoctor.licenseNumber}
                    </p>
                  </div>
                )}
                {selectedDoctor.hospital && (
                  <div className="space-y-1 col-span-2 rounded-lg border border-border/50 p-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Hospital
                    </p>
                    <p className="text-sm font-medium">
                      {selectedDoctor.hospital}
                    </p>
                  </div>
                )}
                {selectedDoctor.address && (
                  <div className="space-y-1 col-span-2 rounded-lg border border-border/50 p-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Address
                    </p>
                    <p className="text-sm font-medium">
                      {selectedDoctor.address}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowViewDialog(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Therapist</DialogTitle>
            <DialogDescription>
              Update therapist information
            </DialogDescription>
          </DialogHeader>
          {editingDoctor && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Username</label>
                  <Input
                    value={editFormData.username || ''}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        username: e.target.value,
                      })
                    }
                    placeholder="Enter username"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Email</label>
                  <Input
                    type="email"
                    value={editFormData.email || ''}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        email: e.target.value,
                      })
                    }
                    placeholder="Enter email"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Specialty</label>
                  <Input
                    value={editFormData.specialty || ''}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        specialty: e.target.value,
                      })
                    }
                    placeholder="Enter specialty"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Hospital</label>
                  <Input
                    value={editFormData.hospital || ''}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        hospital: e.target.value,
                      })
                    }
                    placeholder="Enter hospital"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">License Number</label>
                  <Input
                    value={editFormData.licenseNumber || ''}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        licenseNumber: e.target.value,
                      })
                    }
                    placeholder="Enter license number"
                  />
                </div>
                <div className="space-y-2 col-span-2">
                  <label className="text-sm font-medium">Address</label>
                  <Input
                    value={editFormData.address || ''}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        address: e.target.value,
                      })
                    }
                    placeholder="Enter address"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button onClick={saveEdit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
