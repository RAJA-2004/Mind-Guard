"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Clock, Video } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/use-toast";
import { apiUrl } from "@/lib/config";

interface ApproveConsultationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  consultation: {
    _id: string;
    patientName: string;
    patientEmail: string;
    mentalHealthConcern?: string;
    symptoms?: string;
  };
  onSuccess: () => void;
}

export function ApproveConsultationDialog({
  open,
  onOpenChange,
  consultation,
  onSuccess
}: ApproveConsultationDialogProps) {
  const [date, setDate] = useState<Date>();
  const [time, setTime] = useState<string>("09:00");
  const [notes, setNotes] = useState<string>("");
  const [doctorEmail, setDoctorEmail] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleApprove = async () => {
    if (!date) {
      toast({
        title: "Error",
        description: "Please select a date for the consultation",
        variant: "destructive",
      });
      return;
    }

    if (!time) {
      toast({
        title: "Error",
        description: "Please select a time for the consultation",
        variant: "destructive",
      });
      return;
    }

    console.log('Starting approval process...');
    console.log('Consultation ID:', consultation._id);
    console.log('Date:', date);
    console.log('Time:', time);
    
    setIsSubmitting(true);

    try {
      // Get auth token
      const token = localStorage.getItem('doctor_token') || 
                   localStorage.getItem('mindguard_token') || 
                   localStorage.getItem('token');
                   
      if (!token) {
        throw new Error("Authentication token not found");
      }

      const authToken = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
      const xAuthToken = token.startsWith('Bearer ') ? token.split(' ')[1] : token;

      // Format the date as ISO string
      const appointmentDate = format(date, 'yyyy-MM-dd');
      
      console.log('Sending request to:', `${apiUrl}/api/consultations/${consultation._id}/approve`);
      console.log('Request data:', { appointmentDate, appointmentTime: time, doctorEmail, notes });

      const response = await fetch(`${apiUrl}/api/consultations/${consultation._id}/approve`, {
        method: 'PUT',
        headers: {
          'Authorization': authToken,
          'x-auth-token': xAuthToken,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          appointmentDate,
          appointmentTime: time,
          doctorEmail: doctorEmail || undefined,
          notes: notes || undefined
        })
      });

      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Response data:', data);

      if (!response.ok || !data.success) {
        console.error('Approval failed:', data);
        throw new Error(data.msg || data.error || 'Failed to approve consultation');
      }

      console.log('Consultation approved successfully!');
      toast({
        title: "Success",
        description: `Consultation approved and scheduled for ${format(date, 'PPP')} at ${time}. Meeting link has been generated.`,
      });

      onSuccess();
      onOpenChange(false);
      
      // Reset form
      setDate(undefined);
      setTime("09:00");
      setNotes("");
      setDoctorEmail("");
    } catch (error) {
      console.error('Error approving consultation:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to approve consultation",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Approve & Schedule Consultation</DialogTitle>
          <DialogDescription>
            Schedule a consultation with {consultation.patientName}. A meeting link will be automatically generated.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* Patient Info */}
          <div className="rounded-lg border p-3 bg-muted/50">
            <div className="font-medium">{consultation.patientName}</div>
            <div className="text-sm text-muted-foreground">{consultation.patientEmail}</div>
            {(consultation.mentalHealthConcern || consultation.symptoms) && (
              <div className="text-sm mt-2">
                <span className="font-medium">Concern: </span>
                {consultation.mentalHealthConcern || consultation.symptoms}
              </div>
            )}
          </div>

          {/* Date Selection */}
          <div className="space-y-2">
            <Label htmlFor="date">Consultation Date *</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="date"
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "PPP") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  disabled={(date) =>
                    date < new Date() || date < new Date("1900-01-01")
                  }
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Time Selection */}
          <div className="space-y-2">
            <Label htmlFor="time">Consultation Time *</Label>
            <div className="relative">
              <Clock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Doctor Email (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="doctorEmail">
              Your Email (Optional - for meeting invites)
            </Label>
            <Input
              id="doctorEmail"
              type="email"
              placeholder="doctor@example.com"
              value={doctorEmail}
              onChange={(e) => setDoctorEmail(e.target.value)}
            />
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes for the patient..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          {/* Meeting Info */}
          <div className="rounded-lg border p-3 bg-blue-50 dark:bg-blue-950">
            <div className="flex items-center gap-2 text-sm">
              <Video className="h-4 w-4 text-blue-600" />
              <span className="font-medium">Meeting Link Generation</span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              A Google Meet or Cal.com link will be automatically generated and shared with the patient.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleApprove}
            disabled={isSubmitting || !date || !time}
          >
            {isSubmitting ? "Approving..." : "Approve & Schedule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
