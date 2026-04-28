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
  Users,
  UserCheck,
  UserX,
  UserMinus,
  Shield,
} from 'lucide-react';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { apiUrl } from '@/lib/config';

interface User {
  _id: string;
  username: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  lastActive?: string;
  sessions?: number;
  progress?: string;
  avatarUrl?: string;
  bookings?: any[];
}

type StatusKind = 'active' | 'inactive' | 'suspended' | 'pending';

const STATUS_STYLES: Record<
  StatusKind,
  { label: string; chip: string; dot: string; ring: string }
> = {
  active: {
    label: 'Active',
    chip: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-500/40',
  },
  inactive: {
    label: 'Inactive',
    chip: 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border-slate-500/30',
    dot: 'bg-slate-500',
    ring: 'ring-slate-500/40',
  },
  pending: {
    label: 'Pending',
    chip: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    dot: 'bg-amber-500',
    ring: 'ring-amber-500/40',
  },
  suspended: {
    label: 'Suspended',
    chip: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    dot: 'bg-rose-500',
    ring: 'ring-rose-500/40',
  },
};

function StatusBadge({ status }: { status: string }) {
  const kind = (status?.toLowerCase() as StatusKind) || 'inactive';
  const style = STATUS_STYLES[kind] || STATUS_STYLES.inactive;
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
  iconBg,
  glow,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  iconBg: string;
  glow: string;
}) {
  return (
    <Card
      className={`group relative overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:shadow-lg ${glow}`}
    >
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl ${iconBg} ring-1 ring-inset ring-white/10 transition-transform group-hover:scale-105`}
        >
          <Icon className="h-6 w-6" />
        </div>
      </CardContent>
    </Card>
  );
}

const getToken = () =>
  (typeof window !== 'undefined' &&
    (localStorage.getItem('token') ||
      localStorage.getItem('mindguard_token') ||
      sessionStorage.getItem('token'))) ||
  null;

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  const [showSuspendDialog, setShowSuspendDialog] = useState(false);
  const [userToSuspend, setUserToSuspend] = useState<User | null>(null);

  const [showViewDialog, setShowViewDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editFormData, setEditFormData] = useState({
    username: '',
    email: '',
    status: 'active',
  });
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const token = getToken();
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-auth-token'] = token;
      }

      const response = await fetch(`${apiUrl}/api/test/users`, { headers });
      if (!response.ok) {
        throw new Error(`Failed to fetch patients: ${response.status}`);
      }

      const data = await response.json();
      const patients: any[] = Array.isArray(data) ? data : [data];

      if (patients.length === 0) {
        setError('No patients found in the database.');
        setLoading(false);
        return;
      }

      const transformed: User[] = patients.map((patient: any) => {
        const createdDate =
          patient.createdAt && patient.createdAt.$date
            ? patient.createdAt.$date
            : patient.createdAt || new Date().toISOString();
        return {
          _id:
            patient._id && patient._id.$oid ? patient._id.$oid : patient._id || '',
          username: patient.username || '',
          email: patient.email || '',
          role: 'patient',
          status: patient.status || 'active',
          createdAt: createdDate,
          lastActive: patient.lastActive || 'Unknown',
          avatarUrl: patient.avatarUrl || undefined,
          bookings: patient.bookings || [],
        };
      });

      setUsers(transformed);
      setError(null);
    } catch (err: any) {
      console.error('Error processing patient data:', err);
      setError(err.message || 'Failed to process patient data');
      toast({
        title: 'Error',
        description: err.message || 'Failed to fetch users',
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

  const suspendUser = async () => {
    if (!userToSuspend) return;
    setIsLoading(true);
    try {
      const token = requireAdminToken();
      if (!token) return;

      const response = await fetch(
        `${apiUrl}/api/user/suspend/${userToSuspend._id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-auth-token': token,
          },
        }
      );
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Unknown error' }));
        throw new Error(
          errorData.error || errorData.message || 'Failed to update user status'
        );
      }

      const newStatus =
        userToSuspend.status === 'suspended' ? 'active' : 'suspended';
      setUsers((prev) =>
        prev.map((u) =>
          u._id === userToSuspend._id ? { ...u, status: newStatus } : u
        )
      );

      toast({
        title: 'Success',
        description: `${userToSuspend.username} has been ${
          newStatus === 'suspended' ? 'suspended' : 'activated'
        }`,
      });
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to update user status',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setShowSuspendDialog(false);
      setUserToSuspend(null);
    }
  };

  const deleteUser = async () => {
    if (!userToDelete) return;
    setIsLoading(true);
    try {
      const token = requireAdminToken();
      if (!token) return;

      const response = await fetch(
        `${apiUrl}/api/user/delete/${userToDelete._id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
            'x-auth-token': token,
          },
        }
      );
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Unknown error' }));
        throw new Error(
          errorData.error || errorData.message || 'Failed to delete user'
        );
      }

      setUsers((prev) => prev.filter((u) => u._id !== userToDelete._id));
      toast({
        title: 'User Deleted',
        description: `${userToDelete.username} has been removed.`,
      });
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to delete user',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setShowDeleteDialog(false);
      setUserToDelete(null);
    }
  };

  const viewProfile = (user: User) => {
    setSelectedUser(user);
    setShowViewDialog(true);
  };

  const openEditDialog = (user: User) => {
    setEditingUser(user);
    setEditFormData({
      username: user.username,
      email: user.email,
      status: user.status,
    });
    setShowEditDialog(true);
  };

  const saveEdit = async () => {
    if (!editingUser) return;
    setIsLoading(true);
    try {
      const token = requireAdminToken();
      if (!token) return;

      const response = await fetch(
        `${apiUrl}/api/user/update/${editingUser._id}`,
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
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Unknown error' }));
        throw new Error(
          errorData.error || errorData.message || 'Failed to update user'
        );
      }

      setUsers((prev) =>
        prev.map((u) =>
          u._id === editingUser._id ? { ...u, ...editFormData } : u
        )
      );

      toast({
        title: 'Success',
        description: 'User updated successfully',
      });

      setShowEditDialog(false);
      setEditingUser(null);
    } catch (err: any) {
      toast({
        title: 'Error',
        description: err.message || 'Failed to update user',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const matchesSearch =
        user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase());
      if (activeTab === 'all') return matchesSearch;
      return matchesSearch && user.status === activeTab;
    });
  }, [users, searchTerm, activeTab]);

  const stats = useMemo(() => {
    return {
      total: users.length,
      active: users.filter((u) => u.status === 'active').length,
      inactive: users.filter((u) => u.status === 'inactive').length,
      suspended: users.filter((u) => u.status === 'suspended').length,
    };
  }, [users]);

  const renderTable = (emptyMessage: string) => (
    <Card className="overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm shadow-sm">
      <CardContent className="p-0 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-border/50 hover:bg-transparent">
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                User
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Role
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
            {filteredUsers.length > 0 ? (
              filteredUsers.map((user) => {
                const kind =
                  (user.status?.toLowerCase() as StatusKind) || 'inactive';
                const ringStyle = STATUS_STYLES[kind]?.ring || '';
                return (
                  <TableRow
                    key={user._id}
                    className="group border-border/40 transition-colors hover:bg-muted/40"
                  >
                    <TableCell className="py-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          className={`h-10 w-10 ring-2 ring-offset-2 ring-offset-background transition-all ${ringStyle}`}
                        >
                          <AvatarImage src={user.avatarUrl} alt={user.username} />
                          <AvatarFallback className="bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground font-semibold">
                            {user.username.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-semibold leading-tight truncate">
                            {user.username}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 rounded-md border border-border/50 bg-muted/50 px-2 py-0.5 text-xs font-medium capitalize">
                        <Shield className="h-3 w-3 text-muted-foreground" />
                        {user.role}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={user.status} />
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {new Date(user.createdAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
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
                          <DropdownMenuItem onClick={() => viewProfile(user)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Profile
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(user)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {user.status === 'suspended' ? (
                            <DropdownMenuItem
                              className="text-emerald-600 focus:text-emerald-700 focus:bg-emerald-500/10 dark:text-emerald-400"
                              onClick={() => {
                                setUserToSuspend(user);
                                setShowSuspendDialog(true);
                              }}
                              disabled={user.role === 'admin'}
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Activate
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={() => {
                                setUserToSuspend(user);
                                setShowSuspendDialog(true);
                              }}
                              disabled={user.role === 'admin'}
                            >
                              <Ban className="mr-2 h-4 w-4" />
                              Suspend
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive focus:bg-destructive/10"
                            onClick={() => {
                              setUserToDelete(user);
                              setShowDeleteDialog(true);
                            }}
                            disabled={user.role === 'admin'}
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
                <TableCell colSpan={5} className="h-32 text-center">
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
        <p className="mt-4 text-sm text-muted-foreground">Loading users...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <p className="text-destructive text-lg font-medium">{error}</p>
        <Button variant="outline" onClick={fetchUsers}>
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Premium gradient hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-sm">
        <div className="absolute -top-16 -right-16 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/20">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Monitor, edit, and moderate every patient on MindGuard.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="bg-background/50 backdrop-blur"
            onClick={fetchUsers}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="Total Users"
          value={stats.total}
          iconBg="bg-primary/15 text-primary"
          glow="shadow-primary/10"
        />
        <StatCard
          icon={UserCheck}
          label="Active"
          value={stats.active}
          iconBg="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          glow="shadow-emerald-500/10"
        />
        <StatCard
          icon={UserMinus}
          label="Inactive"
          value={stats.inactive}
          iconBg="bg-slate-500/15 text-slate-500 dark:text-slate-400"
          glow="shadow-slate-500/10"
        />
        <StatCard
          icon={UserX}
          label="Suspended"
          value={stats.suspended}
          iconBg="bg-rose-500/15 text-rose-600 dark:text-rose-400"
          glow="shadow-rose-500/10"
        />
      </div>

      <Tabs
        defaultValue="all"
        className="space-y-4"
        onValueChange={setActiveTab}
      >
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <TabsList className="bg-muted/60 backdrop-blur-sm p-1 h-auto">
            <TabsTrigger
              value="all"
              className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              All Users
            </TabsTrigger>
            <TabsTrigger
              value="active"
              className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Active
              {stats.active > 0 && (
                <span className="ml-2 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {stats.active}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="inactive"
              className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              Inactive
              {stats.inactive > 0 && (
                <span className="ml-2 rounded-full bg-slate-500/15 px-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  {stats.inactive}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="suspended"
              className="data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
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
              placeholder="Search users..."
              className="w-full sm:w-[280px] pl-9 bg-card/60 backdrop-blur"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <TabsContent value="all" className="space-y-4 mt-2">
          {renderTable('No users found')}
        </TabsContent>
        <TabsContent value="active" className="space-y-4 mt-2">
          {renderTable('No active users found')}
        </TabsContent>
        <TabsContent value="inactive" className="space-y-4 mt-2">
          {renderTable('No inactive users found')}
        </TabsContent>
        <TabsContent value="suspended" className="space-y-4 mt-2">
          {renderTable('No suspended users found')}
        </TabsContent>
      </Tabs>

      {/* Suspend / Activate Dialog */}
      <Dialog open={showSuspendDialog} onOpenChange={setShowSuspendDialog}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full ${
                  userToSuspend?.status === 'suspended'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {userToSuspend?.status === 'suspended' ? (
                  <CheckCircle className="h-5 w-5" />
                ) : (
                  <Ban className="h-5 w-5" />
                )}
              </div>
              <div>
                <DialogTitle>
                  {userToSuspend?.status === 'suspended'
                    ? 'Activate User'
                    : 'Suspend User'}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  {userToSuspend?.status === 'suspended'
                    ? 'This user will regain access to the platform.'
                    : 'This user will lose access until reactivated.'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {userToSuspend && (
            <div className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/40 p-3">
              <Avatar>
                <AvatarImage src={userToSuspend.avatarUrl} alt={userToSuspend.username} />
                <AvatarFallback className="bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground font-semibold">
                  {userToSuspend.username.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <span className="font-medium">{userToSuspend.username}</span>
                <span className="text-xs text-muted-foreground">
                  {userToSuspend.email}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSuspendDialog(false)}>
              Cancel
            </Button>
            <Button
              variant={userToSuspend?.status === 'suspended' ? 'default' : 'destructive'}
              onClick={suspendUser}
              disabled={isLoading}
              className={
                userToSuspend?.status === 'suspended'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : ''
              }
            >
              {userToSuspend?.status === 'suspended' ? 'Activate' : 'Suspend'}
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
                <DialogTitle>Delete User</DialogTitle>
                <DialogDescription className="mt-1">
                  This action is permanent and cannot be undone.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {userToDelete && (
            <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <Avatar>
                <AvatarImage src={userToDelete.avatarUrl} alt={userToDelete.username} />
                <AvatarFallback className="bg-gradient-to-br from-destructive to-destructive/60 text-white font-semibold">
                  {userToDelete.username.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col">
                <span className="font-medium">{userToDelete.username}</span>
                <span className="text-xs text-muted-foreground">
                  {userToDelete.email}
                </span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={deleteUser}
              disabled={isLoading}
            >
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Profile Dialog */}
      <Dialog open={showViewDialog} onOpenChange={setShowViewDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>User Profile</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 rounded-xl border border-border/60 bg-gradient-to-br from-card to-muted/30 p-4">
                <Avatar className="h-20 w-20 ring-4 ring-primary/20">
                  <AvatarImage src={selectedUser.avatarUrl} alt={selectedUser.username} />
                  <AvatarFallback className="text-2xl bg-gradient-to-br from-primary to-primary/50 text-primary-foreground font-semibold">
                    {selectedUser.username.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col gap-1">
                  <h3 className="text-2xl font-semibold">{selectedUser.username}</h3>
                  <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
                  <StatusBadge status={selectedUser.status} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-border/50 p-3">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Role
                  </Label>
                  <p className="mt-1 text-sm font-medium capitalize">{selectedUser.role}</p>
                </div>
                <div className="rounded-lg border border-border/50 p-3">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Joined
                  </Label>
                  <p className="mt-1 text-sm font-medium">
                    {new Date(selectedUser.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="rounded-lg border border-border/50 p-3 col-span-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Total Bookings
                  </Label>
                  <p className="mt-1 text-sm font-medium tabular-nums">
                    {selectedUser.bookings?.length || 0}
                  </p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowViewDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update user information</DialogDescription>
          </DialogHeader>
          {editingUser && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-username">Username</Label>
                <Input
                  id="edit-username"
                  value={editFormData.username}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, username: e.target.value })
                  }
                  placeholder="Username"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={editFormData.email}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, email: e.target.value })
                  }
                  placeholder="Email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-status">Status</Label>
                <select
                  id="edit-status"
                  value={editFormData.status}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, status: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="pending">Pending</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={isLoading}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
