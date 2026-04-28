import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TabsContent } from "@/components/ui/tabs";
import { 
  Dialog,
  DialogContent, 
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, User, Mail, Phone, Clock, AlertCircle, CheckCircle, XCircle, FileText, Heart, Trash2, RefreshCw, Loader2, Users } from "lucide-react";
import { userIdKey, apiUrl } from "@/lib/config";
import { toast } from "@/components/ui/use-toast";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PatientProfileView } from "./patient-profile-view";

interface PatientDetails {
  _id: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  patientName: string;
  patientEmail: string;
  patientAge: string;
  patientGender: string;
  hasCompletedQuestionnaire?: boolean;
  mentalHealthConcern?: string;
  appointmentRequestDate?: string;
  status?: string;
  medicalHistory?: string;
  currentMedications?: string[];
  allergies?: string[];
  symptoms?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  source?: string;
}

interface PatientRegistration {
  _id: string;
  patientName: string;
  patientEmail: string;
  patientAge: string;
  patientGender: string;
  medicalHistory: string;
  currentMedications: string[];
  allergies: string[];
  symptoms: string;
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  doctorId: string;
  doctorName?: string;
  doctorSpecialty?: string;
}

export function PatientList() {
  const router = useRouter();
  const [patients, setPatients] = useState<PatientDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<PatientDetails | null>(null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePatientId, setDeletePatientId] = useState<string | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [selectedPatientSource, setSelectedPatientSource] = useState<string | null>(null);
  const [patientSourceCounts, setPatientSourceCounts] = useState({
    registrations: 0,
    extraDetails: 0,
    total: 0
  });

  const fetchDoctorId = useCallback(() => {
    // Try multiple localStorage keys for doctor ID
    const storedDoctorId = 
      localStorage.getItem('doctor_id') || 
      localStorage.getItem('doctorId') || 
      localStorage.getItem('mindguard_user_id') || 
      localStorage.getItem(userIdKey);
    
    if (storedDoctorId) {
      console.log('Using doctor ID:', storedDoctorId);
      setDoctorId(storedDoctorId);
      return storedDoctorId;
    }
    
      setError("Doctor ID not found. Please log in again.");
    return null;
  }, []);

  const getAuthToken = useCallback(() => {
    // Try different token storage locations
    const token = localStorage.getItem('doctor_token') || 
                 localStorage.getItem('mindguard_token') || 
                 localStorage.getItem('token');
                 
    if (!token) {
      console.error('Authentication token not found');
      setError("Authentication token not found. Please log in again.");
      throw new Error('Authentication token not found');
    }
    
    // Format token properly
    return token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }, []);

  const fetchApprovedRegistrations = useCallback(async (id: string) => {
    try {
      setLoading(true);
      
      const authToken = getAuthToken();
      
      let allPatients: PatientDetails[] = [];
      let registrationsCount = 0;
      let extraDetailsCount = 0;
      
      // 1. Fetch from unified appointments endpoint
      console.log('Fetching appointments for doctor ID:', id);
      
      try {
        const appointmentsResponse = await fetch(`${apiUrl}/api/appointments/doctor/${id}`, {
          headers: {
            'Authorization': authToken,
            'Content-Type': 'application/json'
          }
        });
        
        if (appointmentsResponse.ok) {
          const data = await appointmentsResponse.json();
          console.log('Unified appointments data:', data);
          
          if (data.success && Array.isArray(data.data)) {
            // Filter for pending and confirmed appointments (approved patients)
            const appointmentsData = data.data
              .filter((apt: any) => apt.status === 'pending' || apt.status === 'confirmed')
              .map((apt: any) => ({
                _id: apt._id,
                doctorId: apt.doctorId,
                doctorName: apt.doctorName,
                doctorSpecialty: apt.doctorSpecialty,
                patientName: apt.patientName,
                patientEmail: apt.patientEmail,
                patientAge: apt.patientAge,
                patientGender: apt.patientGender,
                mentalHealthConcern: apt.symptoms || apt.mentalHealthConcern,
                medicalHistory: apt.medicalHistory,
                currentMedications: apt.currentMedications,
                allergies: apt.allergies,
                symptoms: apt.symptoms,
                status: apt.status,
                hasCompletedQuestionnaire: apt.hasCompletedQuestionnaire,
                appointmentRequestDate: apt.appointmentDate || apt.createdAt,
                createdAt: apt.createdAt,
                source: 'appointments'
              }));
            
            console.log(`Found ${appointmentsData.length} appointments from unified endpoint`);
            allPatients = [...allPatients, ...appointmentsData];
          }
        }
      } catch (error) {
        console.error('Error fetching appointments:', error);
      }
      
      // 2. Fetch from extra-details-patients endpoint
      console.log('Fetching extra details patients for doctor ID:', id);
      
      try {
        const extraDetailsResponse = await fetch(`${apiUrl}/api/extra-details-patients/doctor/${id}`, {
          headers: {
            'Authorization': authToken,
            'Content-Type': 'application/json'
          }
        });
        
        if (extraDetailsResponse.ok) {
          const data = await extraDetailsResponse.json();
          console.log('Extra details patients data:', data);
          
          if (data.success && Array.isArray(data.data)) {
            const extraDetailsData = data.data.map((patient: any) => ({
              _id: patient._id,
              doctorId: patient.doctorId,
              doctorName: patient.doctorName,
              doctorSpecialty: patient.doctorSpecialty,
              patientName: patient.patientName,
              patientEmail: patient.patientEmail,
              patientAge: patient.patientAge,
              patientGender: patient.patientGender,
              mentalHealthConcern: patient.symptoms || patient.mentalHealthConcern,
              medicalHistory: patient.medicalHistory,
              currentMedications: patient.currentMedications,
              allergies: patient.allergies,
              symptoms: patient.symptoms,
              status: 'confirmed',
              hasCompletedQuestionnaire: patient.hasCompletedQuestionnaire,
              appointmentRequestDate: patient.createdAt,
              createdAt: patient.createdAt,
              source: 'extraDetails'
            }));
            
            console.log(`Found ${extraDetailsData.length} extra details patients`);
            extraDetailsCount = extraDetailsData.length;
            allPatients = [...allPatients, ...extraDetailsData];
          }
        }
      } catch (error) {
        console.error('Error fetching extra details patients:', error);
      }
      
      console.log(`Total patients: ${allPatients.length}`);
      setPatients(allPatients);
      setPatientSourceCounts({
        registrations: registrationsCount,
        extraDetails: extraDetailsCount,
        total: allPatients.length
      });
      
      setError(null);
    } catch (error) {
      console.error('Error fetching patient data:', error);
      setError('Unable to load patient data. Please try again later.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [getAuthToken]);

  // Function to refresh data
  const refreshData = async () => {
    setIsRefreshing(true);
    const id = fetchDoctorId();
    if (id) {
      await fetchApprovedRegistrations(id);
    } else {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    const id = fetchDoctorId();
    if (id) {
      fetchApprovedRegistrations(id);
    }
  }, [fetchDoctorId, fetchApprovedRegistrations]);

  const updatePatientStatus = async (id: string, status: string) => {
    try {
      console.log('Updating patient status:', id, status);
      
      // Find the patient to determine the source
      const patient = patients.find(p => p._id === id);
      const source = patient?.source || 'patient-registrations';
      
      // Get auth token
      const authToken = getAuthToken();
      
      let endpoint = '';
      let method = 'PATCH';
      let body: any = {};
      
      if (source === 'appointments') {
        // For appointments, use the appointments status endpoint
        endpoint = `${apiUrl}/api/appointments/${id}/status`;
        body = { status };
      } else {
        // For patient registrations, use patient-registrations endpoint
        endpoint = `${apiUrl}/api/patient-registrations/${id}/status`;
        body = { status, doctorId };
      }
      
      console.log('Updating status with endpoint:', endpoint);
      
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authToken
        },
        body: JSON.stringify(body)
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
        throw new Error(errorData.message || 'Failed to update patient status');
      }
      
      // Refresh the data to get updated list
      refreshData();
        
      toast({
        title: "Success",
        description: `Patient status updated to ${status}`,
      });
      
      // Close any open dialogs by clearing selected patient
      setSelectedPatient(null);
      setIsDetailsDialogOpen(false);
    } catch (error) {
      console.error('Error updating patient status:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update patient status",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status?: string) => {
    const renderChip = (
      label: string,
      chip: string,
      dot: string
    ) => (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${chip}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
        {label}
      </span>
    );

    switch (status) {
      case 'pending':
        return renderChip(
          'Pending',
          'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
          'bg-amber-500'
        );
      case 'approved':
      case 'accepted':
      case 'active':
      case 'confirmed':
        return renderChip(
          'Active',
          'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
          'bg-emerald-500'
        );
      case 'rejected':
      case 'inactive':
      case 'cancelled':
        return renderChip(
          'Inactive',
          'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
          'bg-rose-500'
        );
      default:
        return renderChip(
          'Approved',
          'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
          'bg-emerald-500'
        );
    }
  };

  const getStatusRing = (status?: string) => {
    switch (status) {
      case 'pending':
        return 'ring-amber-500/40';
      case 'rejected':
      case 'inactive':
      case 'cancelled':
        return 'ring-rose-500/40';
      default:
        return 'ring-emerald-500/40';
    }
  };

  const renderSkeletons = () => {
    return Array(3).fill(0).map((_, i) => (
      <Card key={i} className="p-4">
          <div className="flex items-center gap-4">
            <Skeleton className="h-12 w-12 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-[250px]" />
            <Skeleton className="h-4 w-[200px]" />
          </div>
        </div>
      </Card>
    ));
  };

  const deletePatient = async (id: string, source?: string) => {
    try {
      setIsDeleting(true);
      
      // Get auth token
      const token = localStorage.getItem('doctor_token') || 
                  localStorage.getItem('mindguard_token') || 
                  localStorage.getItem('token');
      
      if (!token) {
        throw new Error("Authentication token not found. Please log in again.");
      }
      
      // Format token properly with Bearer prefix if it doesn't have it
      const authToken = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
      
      // Handle deletion based on source
      let endpoint = '';
      if (source === 'patient-registrations') {
        endpoint = `${apiUrl}/api/patient-registrations/${id}/status`;
        
        // For patient registrations, we just update status to 'rejected' instead of deleting
        const response = await fetch(endpoint, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': authToken
          },
          body: JSON.stringify({ 
            status: 'rejected',
            doctorId 
          })
        });
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
          throw new Error(errorData.message || 'Failed to deactivate patient');
        }
      } else if (source === 'appointments') {
        // For appointments, delete using appointments endpoint
        endpoint = `${apiUrl}/api/appointments/${id}`;
        
        console.log('Deleting appointment with endpoint:', endpoint);
        
        const response = await fetch(endpoint, {
          method: 'DELETE',
          headers: {
            'Authorization': authToken,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
          throw new Error(errorData.message || 'Failed to delete appointment');
        }
      } else {
        // Default to extraDetailsPatients endpoint (for both 'extraDetails' and undefined sources)
        endpoint = `${apiUrl}/api/extra-details-patients/${id}`;
        
        console.log('Deleting patient with endpoint:', endpoint);
        console.log('Using auth token:', authToken.substring(0, 20) + '...');
        
        const response = await fetch(endpoint, {
          method: 'DELETE',
          headers: {
            'Authorization': authToken,
            'Content-Type': 'application/json'
          }
        });
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ message: 'Unknown error' }));
          throw new Error(errorData.message || 'Failed to delete patient');
        }
      }
      
      // Update the local state by removing the deleted patient
      setPatients(patients.filter(patient => patient._id !== id));
      
      // Close the dialog
      setShowDeleteDialog(false);
        
        toast({
          title: "Success",
        description: "Patient has been removed successfully",
      });
    } catch (error) {
      console.error('Error deleting patient:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete patient",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
      setDeletePatientId(null);
      setSelectedPatientSource(null);
    }
  };
  
  const confirmDelete = (id: string, source?: string) => {
    console.log('Confirming delete for patient:', id, 'source:', source);
    setDeletePatientId(id);
    setSelectedPatientSource(source || null);
    setShowDeleteDialog(true);
  };

  if (error) {
  return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center p-8">
          <AlertCircle className="h-10 w-10 text-destructive mb-4" />
          <h3 className="text-xl font-semibold mb-2">Unable to Load Patients</h3>
          <p className="text-muted-foreground text-center mb-6">{error}</p>
          <Button onClick={() => {
            // Clear error and retry
            setError(null);
            refreshData();
          }}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Current Patients</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground mt-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-muted/40 px-2.5 py-0.5 text-xs font-medium">
              <Users className="h-3.5 w-3.5" />
              Total: <span className="tabular-nums text-foreground">{patientSourceCounts.total}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
              Registrations: <span className="tabular-nums">{patientSourceCounts.registrations}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Extra Details: <span className="tabular-nums">{patientSourceCounts.extraDetails}</span>
            </span>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={refreshData}
          disabled={isRefreshing}
          className="flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {loading ? (
        renderSkeletons()
      ) : patients.length > 0 ? (
        <div className="grid gap-3">
          {patients.map((patient) => (
            <Card
              key={patient._id}
              className="group overflow-hidden border-border/50 bg-card/60 backdrop-blur-sm transition-all hover:border-border hover:shadow-lg hover:shadow-primary/5"
            >
              <CardContent className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <Avatar
                      className={`h-12 w-12 ring-2 ring-offset-2 ring-offset-background ${getStatusRing(patient.status)}`}
                    >
                      <AvatarFallback className="bg-gradient-to-br from-primary/80 to-primary/40 text-primary-foreground font-semibold">
                        {patient.patientName.charAt(0).toUpperCase()}
                        {patient.patientName.split(' ')[1]?.[0]?.toUpperCase() || ''}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base leading-tight truncate">
                        {patient.patientName}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                          <Mail className="h-3 w-3" />
                          {patient.patientEmail}
                        </span>
                        <span className="inline-flex items-center rounded-md border border-border/50 bg-muted/40 px-1.5 py-0.5 font-mono text-[10px]">
                          ID: {typeof patient._id === 'string' ? patient._id.substring(0, 8) : ''}
                        </span>
                        {patient.source && (
                          <span
                            className="inline-flex items-center rounded-md border border-border/50 bg-muted/40 px-1.5 py-0.5 text-[10px]"
                            title={`Data source: ${patient.source}`}
                          >
                            {patient.source === 'patient-registrations' ? 'Registration' : 'Details'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {getStatusBadge(patient.status)}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 opacity-60 transition-opacity group-hover:opacity-100"
                      onClick={() => confirmDelete(patient._id, patient.source)}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="sr-only">Delete</span>
                    </Button>
                    <Dialog
                      open={isDetailsDialogOpen && selectedPatient?._id === patient._id}
                      onOpenChange={(open) => {
                        setIsDetailsDialogOpen(open);
                        if (!open) setSelectedPatient(null);
                      }}
                    >
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs"
                          onClick={() => {
                            setSelectedPatient(patient);
                            setIsDetailsDialogOpen(true);
                          }}
                        >
                          View Details
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Patient Details</DialogTitle>
                        </DialogHeader>
                        {selectedPatient && selectedPatient._id === patient._id && (
                          <PatientProfileView
                            patient={selectedPatient}
                            onApprove={async () => {
                              await updatePatientStatus(selectedPatient._id, 'approved');
                              setIsDetailsDialogOpen(false);
                            }}
                            onReject={async () => {
                              await updatePatientStatus(selectedPatient._id, 'rejected');
                              setIsDetailsDialogOpen(false);
                            }}
                          />
                        )}
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-5 pt-4 border-t border-border/40">
                  <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-2.5 py-1.5">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs">
                      {patient.patientAge} years,{' '}
                      {patient.patientGender === 'male'
                        ? 'Male'
                        : patient.patientGender === 'female'
                        ? 'Female'
                        : 'Other'}
                    </span>
                  </div>

                  {patient.appointmentRequestDate && (
                    <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-2.5 py-1.5">
                      <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs">
                        Requested: {new Date(patient.appointmentRequestDate).toLocaleDateString()}
                      </span>
                    </div>
                  )}

                  {patient.medicalHistory && (
                    <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-2.5 py-1.5">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs">Has Medical History</span>
                    </div>
                  )}

                  {patient.mentalHealthConcern && (
                    <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-2.5 py-1.5">
                      <Heart className="h-3.5 w-3.5 text-rose-500" />
                      <span
                        className="text-xs truncate"
                        title={patient.mentalHealthConcern}
                      >
                        {patient.mentalHealthConcern}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-border/50 bg-card/60 backdrop-blur-sm">
          <CardContent className="flex flex-col items-center justify-center p-12">
            <div className="rounded-full bg-muted/60 p-4 mb-4 ring-1 ring-border/50">
              <User className="h-7 w-7 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No Current Patients</h3>
            <p className="text-muted-foreground text-center max-w-sm text-sm">
              You don&apos;t have any approved patients yet. Approve registration requests to see them here.
            </p>
          </CardContent>
        </Card>
      )}
      
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this patient? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletePatientId && deletePatient(deletePatientId, selectedPatientSource || undefined)}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Patient'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
} 