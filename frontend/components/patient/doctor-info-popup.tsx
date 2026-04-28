import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Calendar, Mail, Briefcase, Star, Clock, X, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import { userIdKey, apiUrl } from "@/lib/config";
import { toast } from "@/components/ui/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Form schema for validation
const formSchema = z.object({
  patientName: z.string().min(2, {
    message: "Patient name must be at least 2 characters.",
  }),
  patientEmail: z.string().email({
    message: "Please enter a valid email address.",
  }).regex(/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, {
    message: "Please enter a valid email address."
  }),
  patientAge: z.string().min(1, {
    message: "Age is required.",
  }),
  patientGender: z.string().refine(val => ['male', 'female', 'other', 'prefer-not-to-say'].includes(val), {
    message: "Please select a valid gender option."
  }),
  medicalHistory: z.string().optional().default(''),
  currentMedications: z.string().optional().default(''),
  allergies: z.string().optional().default(''),
  symptoms: z.string().optional().default(''),
  notes: z.string().optional().default('')
});

interface Doctor {
  id: string | number;
  _id?: string;
  name: string;
  fullName?: string;
  email: string;
  specialty: string;
  specialization?: string;
  yearsOfExperience: number;
  rating: number;
  reviews: number;
  avatar: string;
  available: boolean;
  bookingLink: string;
}

interface DoctorInfoPopupProps {
  doctor: Doctor;
  onClose: () => void;
  onAppointmentBooked?: (doctor: Doctor) => void;
}

export function DoctorInfoPopup({ doctor, onClose, onAppointmentBooked }: DoctorInfoPopupProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [patientId, setPatientId] = useState<string | null>(null);

  // Get logged in patient ID
  useEffect(() => {
    // Try multiple localStorage keys to find patient ID
    const storedPatientId = localStorage.getItem(userIdKey) || 
                           localStorage.getItem('patient_id') ||
                           localStorage.getItem('userId') ||
                           localStorage.getItem('user_id');
    
    console.log('🔍 Checking for patient ID in localStorage');
    console.log('- mindguard_user_id:', localStorage.getItem(userIdKey));
    console.log('- patient_id:', localStorage.getItem('patient_id'));
    console.log('- userId:', localStorage.getItem('userId'));
    console.log('- user_id:', localStorage.getItem('user_id'));
    
    if (storedPatientId) {
      console.log('✅ Patient ID found:', storedPatientId);
      setPatientId(storedPatientId);
    } else {
      console.error('❌ No patient ID found in localStorage');
      // Try to get from user object
      const userStr = localStorage.getItem('user');
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user && (user.id || user._id)) {
            const extractedId = user.id || user._id;
            console.log('✅ Patient ID extracted from user object:', extractedId);
            setPatientId(extractedId);
            // Store for future use
            localStorage.setItem(userIdKey, extractedId);
          }
        } catch (err) {
          console.error('Error parsing user object:', err);
        }
      }
    }
  }, []);

  // Initialize form with react-hook-form
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      patientName: "",
      patientEmail: "",
      patientAge: "",
      patientGender: "",
      medicalHistory: "",
      currentMedications: "",
      allergies: "",
      symptoms: "",
      notes: "",
    },
  });

  // Function to safely open Cal.com URL
  const openCalendarLink = useCallback((url: string) => {
    // Ensure we're opening a valid URL
    try {
      // Use window.open directly instead of relying on Cal.com's embed script
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      console.error("Error opening calendar link:", error);
      toast({
        title: "Error",
        description: "Could not open booking calendar. Please try again.",
        variant: "destructive"
      });
    }
  }, []);

  const handleChat = () => {
    onClose();
    router.push("/patient/consultations?tab=chat");
  };

  async function onSubmit(values: z.infer<typeof formSchema>) {
    console.log('🔵 Form submission started');
    console.log('🔵 Form values:', values);
    
    try {
      setIsLoading(true);
      console.log('🔵 Loading state set to true');

      if (!patientId) {
        console.error('❌ Patient ID not found');
        throw new Error("Patient ID not found. Please log in again.");
      }
      console.log('✅ Patient ID found:', patientId);

      // Get auth token from localStorage
      const authToken = localStorage.getItem('mindguard_token');
      if (!authToken) {
        console.error('❌ Auth token not found');
        throw new Error("Authentication token not found. Please log in again.");
      }
      console.log('✅ Auth token found');

      // Prepare unified appointment data
      const appointmentData = {
        // Doctor info
        doctorId: (doctor._id || doctor.id).toString(),
        doctorName: doctor.fullName || doctor.name,
        doctorSpecialty: doctor.specialization || doctor.specialty,
        
        // Patient info
        patientId: patientId.toString(),
        ...values,
        patientGender: values.patientGender === 'prefer-not-to-say' ? 'other' : values.patientGender,
        
        // Medical info
        currentMedications: values.currentMedications ? values.currentMedications.split(',').map(med => med.trim()).filter(Boolean) : [],
        allergies: values.allergies ? values.allergies.split(',').map(allergy => allergy.trim()).filter(Boolean) : [],
        
        // Appointment details
        type: 'virtual',
        appointmentTime: '',
        appointmentDate: null
      };

      console.log('🔵 Submitting appointment data:', appointmentData);
      console.log('🔵 API URL:', apiUrl);

      // Submit to unified appointments endpoint
      const response = await fetch(`${apiUrl}/api/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify(appointmentData)
      });

      console.log('🔵 Response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error('❌ Response error:', errorData);
        throw new Error(errorData?.msg || `Server error: ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ Response data:', data);

      if (data.success) {
        // Reset form
        form.reset();

        if (onAppointmentBooked) {
          onAppointmentBooked(doctor);
        }

        // Close popup immediately
        onClose();

        // Show success toast with clear confirmation
        toast({
          title: "✅ Registration Submitted Successfully!",
          description: `Your consultation request has been sent to ${doctor.fullName || doctor.name}. Please wait for the doctor's approval. You'll be notified once approved.`,
          duration: 6000,
        });
      } else {
        throw new Error(data.msg || "Failed to submit appointment request");
      }
    } catch (error) {
      console.error("Error submitting appointment:", error);
      
      // Show detailed error message
      const errorMessage = error instanceof Error ? error.message : "An error occurred while submitting your appointment";
      
      toast({
        title: "❌ Submission Failed",
        description: errorMessage + " Please try again or contact support if the issue persists.",
        variant: "destructive",
        duration: 6000,
      });
      
      // Don't close the popup so user can retry
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] relative flex flex-col overflow-hidden">
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-2 top-2 rounded-full z-10"
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
        <CardContent className="p-0 flex flex-col h-full overflow-hidden">
          {/* Header Section */}
          <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-6 rounded-t-lg flex-shrink-0">
            <div className="flex items-center gap-6">
              <Avatar className="h-24 w-24 border-4 border-background">
                <AvatarImage src={doctor.avatar} />
                <AvatarFallback>{doctor.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <h3 className="text-2xl font-semibold">{doctor.name}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="secondary" className="text-sm">
                    {doctor.specialty}
                  </Badge>
                  {doctor.available ? (
                    <Badge variant="outline" className="text-sm">Available</Badge>
                  ) : (
                    <Badge variant="outline" className="text-sm text-red-500">Unavailable</Badge>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Content Section - Scrollable */}
          <div className="p-6 space-y-6 overflow-y-auto flex-grow">
            {/* Contact Information */}
            <div className="space-y-4">
              <h4 className="text-lg font-medium">Contact Information</h4>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-5 w-5" />
                <span>{doctor.email}</span>
              </div>
            </div>

            {/* Professional Information */}
            <div className="space-y-4">
              <h4 className="text-lg font-medium">Professional Information</h4>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Briefcase className="h-5 w-5" />
                  <span>{doctor.specialty}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="h-5 w-5" />
                  <span>{doctor.yearsOfExperience} years of experience</span>
                </div>
              </div>
            </div>

            {/* Ratings */}
            <div className="space-y-4">
              <h4 className="text-lg font-medium">Rating</h4>
              <div className="flex items-center gap-2">
                <div className="flex items-center">
                  <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
                  <span className="ml-1 font-medium">{doctor.rating.toFixed(1)}</span>
                </div>
              </div>
            </div>

            {/* Patient Information Form */}
            <div className="space-y-4">
              <h4 className="text-lg font-medium">Patient Information</h4>
              <Form {...form}>
                <form 
                  onSubmit={form.handleSubmit(
                    onSubmit,
                    (errors) => {
                      console.log('❌ Form validation errors:', errors);
                      // Show the first error
                      const firstError = Object.keys(errors)[0];
                      const errorMessage = errors[firstError as keyof typeof errors]?.message;
                      
                      toast({
                        title: "⚠️ Please Fill Required Fields",
                        description: errorMessage || "Please fill all required fields correctly",
                        variant: "destructive",
                        duration: 5000,
                      });
                    }
                  )} 
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="patientName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Patient Name</FormLabel>
                          <FormControl>
                            <Input placeholder="John Doe" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="patientEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input placeholder="patient@example.com" type="email" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="patientAge"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Age</FormLabel>
                          <FormControl>
                            <Input placeholder="30" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="patientGender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gender</FormLabel>
                          <FormControl>
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select gender" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="male">Male</SelectItem>
                                <SelectItem value="female">Female</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                                <SelectItem value="prefer-not-to-say">Prefer not to say</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="medicalHistory"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Medical History</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Enter medical history"
                            className="min-h-[80px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="currentMedications"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current Medications</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Enter medications separated by commas"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Enter medications separated by commas (e.g. Prozac, Lexapro)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="allergies"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Allergies</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Enter allergies separated by commas"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Enter allergies separated by commas (e.g. Penicillin, Peanuts)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="symptoms"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Symptoms</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Enter current symptoms"
                            className="min-h-[80px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Additional Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Any additional notes or concerns"
                            className="min-h-[80px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="flex gap-4">
                    <Button 
                      className="flex items-center gap-2 flex-1" 
                      onClick={handleChat}
                      type="button"
                      variant="outline"
                    >
                      <MessageSquare className="h-5 w-5" />
                      Send Message
                    </Button>
                    <Button 
                      className="flex items-center gap-2 flex-1"
                      type="submit"
                      disabled={isLoading}
                      onClick={() => {
                        console.log('🔵🔵🔵 SUBMIT BUTTON CLICKED 🔵🔵🔵');
                        console.log('Form state:', form.formState);
                        console.log('Form values:', form.getValues());
                        console.log('Form errors:', form.formState.errors);
                      }}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <Calendar className="h-5 w-5" />
                          Submit Registration
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
} 