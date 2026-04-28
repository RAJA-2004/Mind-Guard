"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Camera,
  CameraOff,
  Play,
  Pause,
  RotateCcw,
  Activity,
  Timer,
  Dumbbell,
  PersonStanding,
  Flame,
  Trophy,
  AlertCircle,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Exercise types
type ExerciseType = "pushups" | "bicep-curls" | "squats" | "plank" | "vrikshasana" | "utkatasana" | "bhujangasana";

type ExerciseCategory = "strength" | "yoga";

interface Exercise {
  id: ExerciseType;
  name: string;
  category: ExerciseCategory;
  type: "reps" | "time";
  description: string;
  icon: React.ReactNode;
}

const exercises: Exercise[] = [
  {
    id: "pushups",
    name: "Push-Ups",
    category: "strength",
    type: "reps",
    description: "Upper body strength exercise",
    icon: <Dumbbell className="h-5 w-5" />,
  },
  {
    id: "bicep-curls",
    name: "Bicep Curls",
    category: "strength",
    type: "reps",
    description: "Arm strength exercise",
    icon: <Dumbbell className="h-5 w-5" />,
  },
  {
    id: "squats",
    name: "Squats",
    category: "strength",
    type: "reps",
    description: "Lower body strength exercise",
    icon: <Dumbbell className="h-5 w-5" />,
  },
  {
    id: "plank",
    name: "Plank",
    category: "strength",
    type: "time",
    description: "Core strength static hold",
    icon: <PersonStanding className="h-5 w-5" />,
  },
  {
    id: "vrikshasana",
    name: "Vrikshasana",
    category: "yoga",
    type: "time",
    description: "Tree Pose - Balance & focus",
    icon: <PersonStanding className="h-5 w-5" />,
  },
  {
    id: "utkatasana",
    name: "Utkatasana",
    category: "yoga",
    type: "time",
    description: "Chair Pose - Leg strength",
    icon: <PersonStanding className="h-5 w-5" />,
  },
  {
    id: "bhujangasana",
    name: "Bhujangasana",
    category: "yoga",
    type: "time",
    description: "Cobra Pose - Back flexibility",
    icon: <PersonStanding className="h-5 w-5" />,
  },
];

// Pose detection landmark indices (MediaPipe)
const POSE_LANDMARKS = {
  NOSE: 0,
  LEFT_EYE_INNER: 1,
  LEFT_EYE: 2,
  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4,
  RIGHT_EYE: 5,
  RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  MOUTH_LEFT: 9,
  MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_PINKY: 17,
  RIGHT_PINKY: 18,
  LEFT_INDEX: 19,
  RIGHT_INDEX: 20,
  LEFT_THUMB: 21,
  RIGHT_THUMB: 22,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
};

// Skeleton connections for stick figure
const SKELETON_CONNECTIONS = [
  // Head to shoulders
  [POSE_LANDMARKS.NOSE, POSE_LANDMARKS.LEFT_SHOULDER],
  [POSE_LANDMARKS.NOSE, POSE_LANDMARKS.RIGHT_SHOULDER],
  // Shoulders
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER],
  // Left arm
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_ELBOW],
  [POSE_LANDMARKS.LEFT_ELBOW, POSE_LANDMARKS.LEFT_WRIST],
  // Right arm
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_ELBOW],
  [POSE_LANDMARKS.RIGHT_ELBOW, POSE_LANDMARKS.RIGHT_WRIST],
  // Torso
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_HIP],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_HIP],
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP],
  // Left leg
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.LEFT_KNEE],
  [POSE_LANDMARKS.LEFT_KNEE, POSE_LANDMARKS.LEFT_ANKLE],
  // Right leg
  [POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.RIGHT_KNEE],
  [POSE_LANDMARKS.RIGHT_KNEE, POSE_LANDMARKS.RIGHT_ANKLE],
];

interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility: number;
}

interface SessionStats {
  totalReps: number;
  totalTime: number;
  exercisesCompleted: string[];
  caloriesBurned: number;
}

export function ExerciseTracker() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const poseRef = useRef<any>(null);
  const animationFrameRef = useRef<number>();

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<ExerciseType>("pushups");
  const [repCount, setRepCount] = useState(0);
  const [holdTime, setHoldTime] = useState(0);
  const [isInPosition, setIsInPosition] = useState(false);
  const [movementState, setMovementState] = useState<string>("Ready");
  const [poseLoaded, setPoseLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[] | null>(null);

  // Refs to avoid state updates on every frame (prevents lag)
  const isInPositionRef = useRef(false);
  const movementStateRef = useRef("Ready");
  const repCountRef = useRef(0);
  const lastUIUpdateRef = useRef(0);

  // Session stats
  const [sessionStats, setSessionStats] = useState<SessionStats>({
    totalReps: 0,
    totalTime: 0,
    exercisesCompleted: [],
    caloriesBurned: 0,
  });

  // Exercise state machine refs (to avoid stale closures)
  const exerciseStateRef = useRef({
    isDown: false,
    isUp: true,
    lastAngle: 0,
    holdStartTime: 0,
    smoothedAngles: [] as number[],
  });

  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Get current exercise details
  const currentExercise = exercises.find((e) => e.id === selectedExercise)!;

  // Calculate angle between three points
  const calculateAngle = useCallback((a: Landmark, b: Landmark, c: Landmark): number => {
    const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
    let angle = Math.abs((radians * 180.0) / Math.PI);
    if (angle > 180.0) {
      angle = 360 - angle;
    }
    return angle;
  }, []);

  // Smooth angle to reduce jitter
  const smoothAngle = useCallback((newAngle: number, history: number[], maxHistory: number = 5): number => {
    history.push(newAngle);
    if (history.length > maxHistory) {
      history.shift();
    }
    return history.reduce((a, b) => a + b, 0) / history.length;
  }, []);

  // Draw stick figure on canvas
  const drawStickFigure = useCallback(
    (ctx: CanvasRenderingContext2D, landmarks: Landmark[], width: number, height: number) => {
      ctx.clearRect(0, 0, width, height);

      // Use ref value for color to avoid re-renders
      const inPosition = isInPositionRef.current;

      // Draw connections (bones)
      ctx.strokeStyle = inPosition ? "#22c55e" : "#3b82f6";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";

      SKELETON_CONNECTIONS.forEach(([startIdx, endIdx]) => {
        const start = landmarks[startIdx];
        const end = landmarks[endIdx];

        if (start && end && start.visibility > 0.5 && end.visibility > 0.5) {
          ctx.beginPath();
          ctx.moveTo(start.x * width, start.y * height);
          ctx.lineTo(end.x * width, end.y * height);
          ctx.stroke();
        }
      });

      // Draw joints (circles)
      const jointIndices = [
        POSE_LANDMARKS.NOSE,
        POSE_LANDMARKS.LEFT_SHOULDER,
        POSE_LANDMARKS.RIGHT_SHOULDER,
        POSE_LANDMARKS.LEFT_ELBOW,
        POSE_LANDMARKS.RIGHT_ELBOW,
        POSE_LANDMARKS.LEFT_WRIST,
        POSE_LANDMARKS.RIGHT_WRIST,
        POSE_LANDMARKS.LEFT_HIP,
        POSE_LANDMARKS.RIGHT_HIP,
        POSE_LANDMARKS.LEFT_KNEE,
        POSE_LANDMARKS.RIGHT_KNEE,
        POSE_LANDMARKS.LEFT_ANKLE,
        POSE_LANDMARKS.RIGHT_ANKLE,
      ];

      jointIndices.forEach((idx) => {
        const landmark = landmarks[idx];
        if (landmark && landmark.visibility > 0.5) {
          ctx.beginPath();
          ctx.arc(landmark.x * width, landmark.y * height, 8, 0, 2 * Math.PI);
          ctx.fillStyle = inPosition ? "#16a34a" : "#2563eb";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });
    },
    [] // Remove isInPosition dependency to prevent re-creation
  );

  // Process pose for push-ups
  const processPushups = useCallback(
    (landmarks: Landmark[]) => {
      const leftShoulder = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
      const rightShoulder = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
      const leftElbow = landmarks[POSE_LANDMARKS.LEFT_ELBOW];
      const rightElbow = landmarks[POSE_LANDMARKS.RIGHT_ELBOW];
      const leftWrist = landmarks[POSE_LANDMARKS.LEFT_WRIST];
      const rightWrist = landmarks[POSE_LANDMARKS.RIGHT_WRIST];

      if (!leftShoulder || !rightShoulder || !leftElbow || !rightElbow || !leftWrist || !rightWrist) {
        return;
      }

      // Calculate elbow angles
      const leftAngle = calculateAngle(leftShoulder, leftElbow, leftWrist);
      const rightAngle = calculateAngle(rightShoulder, rightElbow, rightWrist);
      const avgAngle = (leftAngle + rightAngle) / 2;

      const smoothedAngle = smoothAngle(avgAngle, exerciseStateRef.current.smoothedAngles);

      const state = exerciseStateRef.current;

      // Down position: arms bent (angle < 100)
      if (smoothedAngle < 100 && state.isUp) {
        state.isDown = true;
        state.isUp = false;
        isInPositionRef.current = true;
        movementStateRef.current = "Down";
      }

      // Up position: arms extended (angle > 160)
      if (smoothedAngle > 160 && state.isDown) {
        state.isUp = true;
        state.isDown = false;
        repCountRef.current += 1;
        isInPositionRef.current = false;
        movementStateRef.current = "Up - Rep Complete!";
      }
    },
    [calculateAngle, smoothAngle]
  );

  // Process pose for bicep curls
  const processBicepCurls = useCallback(
    (landmarks: Landmark[]) => {
      const leftShoulder = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
      const rightShoulder = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
      const leftElbow = landmarks[POSE_LANDMARKS.LEFT_ELBOW];
      const rightElbow = landmarks[POSE_LANDMARKS.RIGHT_ELBOW];
      const leftWrist = landmarks[POSE_LANDMARKS.LEFT_WRIST];
      const rightWrist = landmarks[POSE_LANDMARKS.RIGHT_WRIST];

      if (!leftShoulder || !leftElbow || !leftWrist || !rightShoulder || !rightElbow || !rightWrist) {
        return;
      }

      const leftAngle = calculateAngle(leftShoulder, leftElbow, leftWrist);
      const rightAngle = calculateAngle(rightShoulder, rightElbow, rightWrist);
      const avgAngle = (leftAngle + rightAngle) / 2;

      const smoothedAngle = smoothAngle(avgAngle, exerciseStateRef.current.smoothedAngles);

      const state = exerciseStateRef.current;

      // Curled position: angle < 70
      if (smoothedAngle < 70 && state.isUp) {
        state.isDown = true;
        state.isUp = false;
        isInPositionRef.current = true;
        movementStateRef.current = "Curl";
      }

      // Extended position: angle > 150
      if (smoothedAngle > 150 && state.isDown) {
        state.isUp = true;
        state.isDown = false;
        repCountRef.current += 1;
        isInPositionRef.current = false;
        movementStateRef.current = "Extend - Rep Complete!";
      }
    },
    [calculateAngle, smoothAngle]
  );

  // Process pose for squats
  const processSquats = useCallback(
    (landmarks: Landmark[]) => {
      const leftHip = landmarks[POSE_LANDMARKS.LEFT_HIP];
      const rightHip = landmarks[POSE_LANDMARKS.RIGHT_HIP];
      const leftKnee = landmarks[POSE_LANDMARKS.LEFT_KNEE];
      const rightKnee = landmarks[POSE_LANDMARKS.RIGHT_KNEE];
      const leftAnkle = landmarks[POSE_LANDMARKS.LEFT_ANKLE];
      const rightAnkle = landmarks[POSE_LANDMARKS.RIGHT_ANKLE];

      if (!leftHip || !rightHip || !leftKnee || !rightKnee || !leftAnkle || !rightAnkle) {
        return;
      }

      const leftAngle = calculateAngle(leftHip, leftKnee, leftAnkle);
      const rightAngle = calculateAngle(rightHip, rightKnee, rightAnkle);
      const avgAngle = (leftAngle + rightAngle) / 2;

      const smoothedAngle = smoothAngle(avgAngle, exerciseStateRef.current.smoothedAngles);

      const state = exerciseStateRef.current;

      // Down position: knees bent (angle < 100)
      if (smoothedAngle < 100 && state.isUp) {
        state.isDown = true;
        state.isUp = false;
        isInPositionRef.current = true;
        movementStateRef.current = "Squat Down";
      }

      // Up position: standing (angle > 160)
      if (smoothedAngle > 160 && state.isDown) {
        state.isUp = true;
        state.isDown = false;
        repCountRef.current += 1;
        isInPositionRef.current = false;
        movementStateRef.current = "Stand - Rep Complete!";
      }
    },
    [calculateAngle, smoothAngle]
  );

  // Process pose for plank
  const processPlank = useCallback(
    (landmarks: Landmark[]) => {
      const leftShoulder = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
      const rightShoulder = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
      const leftHip = landmarks[POSE_LANDMARKS.LEFT_HIP];
      const rightHip = landmarks[POSE_LANDMARKS.RIGHT_HIP];
      const leftAnkle = landmarks[POSE_LANDMARKS.LEFT_ANKLE];
      const rightAnkle = landmarks[POSE_LANDMARKS.RIGHT_ANKLE];

      if (!leftShoulder || !rightShoulder || !leftHip || !rightHip || !leftAnkle || !rightAnkle) {
        isInPositionRef.current = false;
        movementStateRef.current = "Position not detected";
        return;
      }

      // Calculate body alignment angle
      const shoulder = { x: (leftShoulder.x + rightShoulder.x) / 2, y: (leftShoulder.y + rightShoulder.y) / 2, z: 0, visibility: 1 };
      const hip = { x: (leftHip.x + rightHip.x) / 2, y: (leftHip.y + rightHip.y) / 2, z: 0, visibility: 1 };
      const ankle = { x: (leftAnkle.x + rightAnkle.x) / 2, y: (leftAnkle.y + rightAnkle.y) / 2, z: 0, visibility: 1 };

      const angle = calculateAngle(shoulder, hip, ankle);

      // Plank position: body relatively straight (angle between 160-200)
      const isPlankPosition = angle > 160 && angle < 200;

      if (isPlankPosition) {
        isInPositionRef.current = true;
        movementStateRef.current = "Plank Hold";
      } else {
        isInPositionRef.current = false;
        movementStateRef.current = "Adjust your position";
      }
    },
    [calculateAngle]
  );

  // Process pose for Vrikshasana (Tree Pose)
  const processVrikshasana = useCallback(
    (landmarks: Landmark[]) => {
      const leftHip = landmarks[POSE_LANDMARKS.LEFT_HIP];
      const rightHip = landmarks[POSE_LANDMARKS.RIGHT_HIP];
      const leftKnee = landmarks[POSE_LANDMARKS.LEFT_KNEE];
      const rightKnee = landmarks[POSE_LANDMARKS.RIGHT_KNEE];
      const leftAnkle = landmarks[POSE_LANDMARKS.LEFT_ANKLE];
      const rightAnkle = landmarks[POSE_LANDMARKS.RIGHT_ANKLE];

      if (!leftHip || !rightHip || !leftKnee || !rightKnee || !leftAnkle || !rightAnkle) {
        isInPositionRef.current = false;
        movementStateRef.current = "Position not detected";
        return;
      }

      // Check if one leg is raised (one knee is significantly higher than the other)
      const leftKneeHeight = leftKnee.y;
      const rightKneeHeight = rightKnee.y;
      const kneeDiff = Math.abs(leftKneeHeight - rightKneeHeight);

      // One foot should be placed on the inner thigh of the standing leg
      const isTreePose = kneeDiff > 0.1;

      if (isTreePose) {
        isInPositionRef.current = true;
        movementStateRef.current = "Tree Pose Hold";
      } else {
        isInPositionRef.current = false;
        movementStateRef.current = "Lift one foot to inner thigh";
      }
    },
    []
  );

  // Process pose for Utkatasana (Chair Pose)
  const processUtkatasana = useCallback(
    (landmarks: Landmark[]) => {
      const leftHip = landmarks[POSE_LANDMARKS.LEFT_HIP];
      const rightHip = landmarks[POSE_LANDMARKS.RIGHT_HIP];
      const leftKnee = landmarks[POSE_LANDMARKS.LEFT_KNEE];
      const rightKnee = landmarks[POSE_LANDMARKS.RIGHT_KNEE];
      const leftAnkle = landmarks[POSE_LANDMARKS.LEFT_ANKLE];
      const rightAnkle = landmarks[POSE_LANDMARKS.RIGHT_ANKLE];
      const leftShoulder = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
      const rightShoulder = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
      const leftWrist = landmarks[POSE_LANDMARKS.LEFT_WRIST];
      const rightWrist = landmarks[POSE_LANDMARKS.RIGHT_WRIST];

      if (!leftHip || !rightHip || !leftKnee || !rightKnee || !leftAnkle || !rightAnkle) {
        isInPositionRef.current = false;
        movementStateRef.current = "Position not detected";
        return;
      }

      // Calculate knee angle for squat-like position
      const leftAngle = calculateAngle(leftHip, leftKnee, leftAnkle);
      const rightAngle = calculateAngle(rightHip, rightKnee, rightAnkle);
      const avgKneeAngle = (leftAngle + rightAngle) / 2;

      // Chair pose: knees bent at moderate angle (100-150), arms raised
      const isChairPose = avgKneeAngle > 100 && avgKneeAngle < 150;

      // Check if arms are raised
      const armsRaised = leftWrist && rightWrist && leftShoulder && rightShoulder &&
        leftWrist.y < leftShoulder.y && rightWrist.y < rightShoulder.y;

      if (isChairPose && armsRaised) {
        isInPositionRef.current = true;
        movementStateRef.current = "Chair Pose Hold";
      } else if (isChairPose) {
        isInPositionRef.current = true;
        movementStateRef.current = "Raise your arms";
      } else {
        isInPositionRef.current = false;
        movementStateRef.current = "Bend knees, raise arms";
      }
    },
    [calculateAngle]
  );

  // Process pose for Bhujangasana (Cobra Pose)
  const processBhujangasana = useCallback(
    (landmarks: Landmark[]) => {
      const leftShoulder = landmarks[POSE_LANDMARKS.LEFT_SHOULDER];
      const rightShoulder = landmarks[POSE_LANDMARKS.RIGHT_SHOULDER];
      const leftHip = landmarks[POSE_LANDMARKS.LEFT_HIP];
      const rightHip = landmarks[POSE_LANDMARKS.RIGHT_HIP];
      const leftElbow = landmarks[POSE_LANDMARKS.LEFT_ELBOW];
      const rightElbow = landmarks[POSE_LANDMARKS.RIGHT_ELBOW];

      if (!leftShoulder || !rightShoulder || !leftHip || !rightHip) {
        isInPositionRef.current = false;
        movementStateRef.current = "Position not detected";
        return;
      }

      // In cobra pose, shoulders should be higher than hips (chest lifted)
      const avgShoulderY = (leftShoulder.y + rightShoulder.y) / 2;
      const avgHipY = (leftHip.y + rightHip.y) / 2;

      // Shoulders should be noticeably higher (smaller y value) than hips
      const isCobraPose = avgShoulderY < avgHipY - 0.05;

      if (isCobraPose) {
        isInPositionRef.current = true;
        movementStateRef.current = "Cobra Pose Hold";
      } else {
        isInPositionRef.current = false;
        movementStateRef.current = "Lift your chest";
      }
    },
    []
  );

  // Main pose processing function
  const processPose = useCallback(
    (landmarks: Landmark[]) => {
      if (!isTracking) return;

      switch (selectedExercise) {
        case "pushups":
          processPushups(landmarks);
          break;
        case "bicep-curls":
          processBicepCurls(landmarks);
          break;
        case "squats":
          processSquats(landmarks);
          break;
        case "plank":
          processPlank(landmarks);
          break;
        case "vrikshasana":
          processVrikshasana(landmarks);
          break;
        case "utkatasana":
          processUtkatasana(landmarks);
          break;
        case "bhujangasana":
          processBhujangasana(landmarks);
          break;
      }
    },
    [
      isTracking,
      selectedExercise,
      processPushups,
      processBicepCurls,
      processSquats,
      processPlank,
      processVrikshasana,
      processUtkatasana,
      processBhujangasana,
    ]
  );

  // Hold time tracking for time-based exercises
  useEffect(() => {
    if (currentExercise.type === "time" && isTracking) {
      if (isInPosition) {
        if (!holdTimerRef.current) {
          holdTimerRef.current = setInterval(() => {
            setHoldTime((prev) => prev + 1);
          }, 1000);
        }
      } else {
        if (holdTimerRef.current) {
          clearInterval(holdTimerRef.current);
          holdTimerRef.current = null;
        }
      }
    }

    return () => {
      if (holdTimerRef.current) {
        clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };
  }, [isInPosition, isTracking, currentExercise.type]);

  // Sync refs to state periodically to update UI without causing lag
  useEffect(() => {
    if (!isTracking) return;

    const syncInterval = setInterval(() => {
      const now = Date.now();
      // Only update if values have changed (throttle UI updates)
      if (now - lastUIUpdateRef.current > 100) {
        lastUIUpdateRef.current = now;

        // Sync position state
        setIsInPosition(isInPositionRef.current);

        // Sync movement state
        setMovementState(movementStateRef.current);

        // Sync rep count
        if (repCountRef.current !== repCount) {
          setRepCount(repCountRef.current);
        }
      }
    }, 100); // Update UI at 10fps max

    return () => clearInterval(syncInterval);
  }, [isTracking, repCount]);

  // Initialize MediaPipe Pose
  useEffect(() => {
    const loadPoseDetection = async () => {
      try {
        // @ts-ignore - MediaPipe types
        const { Pose } = await import("@mediapipe/pose");
        // @ts-ignore
        const { Camera } = await import("@mediapipe/camera_utils");

        const pose = new Pose({
          locateFile: (file: string) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
          },
        });

        pose.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          smoothSegmentation: false,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        pose.onResults((results: any) => {
          if (results.poseLandmarks) {
            setLandmarks(results.poseLandmarks);
            processPose(results.poseLandmarks);

            // Draw on canvas
            if (canvasRef.current) {
              const ctx = canvasRef.current.getContext("2d");
              if (ctx) {
                drawStickFigure(
                  ctx,
                  results.poseLandmarks,
                  canvasRef.current.width,
                  canvasRef.current.height
                );
              }
            }
          }
        });

        poseRef.current = { pose, Camera };
        setPoseLoaded(true);
      } catch (err) {
        console.error("Failed to load pose detection:", err);
        setError("Failed to load pose detection. Please refresh the page.");
      }
    };

    loadPoseDetection();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [processPose, drawStickFigure]);

  // Start camera
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        // Set canvas dimensions
        if (canvasRef.current) {
          canvasRef.current.width = 640;
          canvasRef.current.height = 480;
        }

        // Start pose detection
        if (poseRef.current) {
          const camera = new poseRef.current.Camera(videoRef.current, {
            onFrame: async () => {
              if (videoRef.current && poseRef.current) {
                await poseRef.current.pose.send({ image: videoRef.current });
              }
            },
            width: 640,
            height: 480,
          });
          camera.start();
        }

        setIsCameraOn(true);
        setError(null);
      }
    } catch (err) {
      console.error("Failed to access camera:", err);
      setError("Failed to access camera. Please allow camera permissions.");
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
    setIsTracking(false);
    setLandmarks(null);

    // Clear canvas
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
  };

  // Toggle tracking
  const toggleTracking = () => {
    if (!isTracking) {
      // Reset state when starting
      exerciseStateRef.current = {
        isDown: false,
        isUp: true,
        lastAngle: 0,
        holdStartTime: 0,
        smoothedAngles: [],
      };
      // Reset refs
      isInPositionRef.current = false;
      movementStateRef.current = "Ready";
      repCountRef.current = 0;
    }
    setIsTracking(!isTracking);
  };

  // Reset counters
  const resetCounters = () => {
    // Update session stats before resetting
    setSessionStats((prev) => {
      const allExercises = [...prev.exercisesCompleted, selectedExercise];
      const uniqueExercises = allExercises.filter((item, index) => allExercises.indexOf(item) === index);
      return {
        totalReps: prev.totalReps + repCount,
        totalTime: prev.totalTime + holdTime,
        exercisesCompleted: uniqueExercises,
        caloriesBurned: prev.caloriesBurned + Math.round(repCount * 0.5 + holdTime * 0.1),
      };
    });

    setRepCount(0);
    setHoldTime(0);
    setMovementState("Ready");
    setIsInPosition(false);
    // Reset refs
    isInPositionRef.current = false;
    movementStateRef.current = "Ready";
    repCountRef.current = 0;
    exerciseStateRef.current = {
      isDown: false,
      isUp: true,
      lastAngle: 0,
      holdStartTime: 0,
      smoothedAngles: [],
    };
  };

  // Change exercise
  const handleExerciseChange = (exercise: ExerciseType) => {
    resetCounters();
    setSelectedExercise(exercise);
  };

  // Format time
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6">
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Camera Feed Section */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Camera className="h-5 w-5" />
                    Live Camera Feed
                  </CardTitle>
                  <CardDescription>
                    Position yourself in front of the camera for tracking
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {isCameraOn ? (
                    <>
                      <Button
                        variant={isTracking ? "destructive" : "default"}
                        onClick={toggleTracking}
                        disabled={!poseLoaded}
                      >
                        {isTracking ? (
                          <>
                            <Pause className="h-4 w-4 mr-2" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4 mr-2" />
                            Start
                          </>
                        )}
                      </Button>
                      <Button variant="outline" onClick={stopCamera}>
                        <CameraOff className="h-4 w-4 mr-2" />
                        Stop Camera
                      </Button>
                    </>
                  ) : (
                    <Button onClick={startCamera} disabled={!poseLoaded}>
                      <Camera className="h-4 w-4 mr-2" />
                      {poseLoaded ? "Start Camera" : "Loading..."}
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="relative aspect-video bg-gray-900 rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1]"
                  playsInline
                  muted
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full object-cover transform scale-x-[-1]"
                />

                {!isCameraOn && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center text-white">
                      <Camera className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg">Camera is off</p>
                      <p className="text-sm opacity-75">Click "Start Camera" to begin</p>
                    </div>
                  </div>
                )}

                {/* Tracking overlay */}
                {isCameraOn && isTracking && (
                  <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
                    <div className="bg-black/70 rounded-lg px-4 py-2">
                      <p className="text-white font-semibold">{currentExercise.name}</p>
                      <p className="text-white/80 text-sm">{movementState}</p>
                    </div>
                    <div className="bg-black/70 rounded-lg px-4 py-2 text-center">
                      {currentExercise.type === "reps" ? (
                        <>
                          <p className="text-3xl font-bold text-green-400">{repCount}</p>
                          <p className="text-white/80 text-sm">Reps</p>
                        </>
                      ) : (
                        <>
                          <p className="text-3xl font-bold text-blue-400">{formatTime(holdTime)}</p>
                          <p className="text-white/80 text-sm">Hold Time</p>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Position indicator */}
                {isCameraOn && isTracking && (
                  <div className="absolute bottom-4 left-4 right-4">
                    <div className="bg-black/70 rounded-lg px-4 py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-3 h-3 rounded-full ${isInPosition ? "bg-green-500 animate-pulse" : "bg-yellow-500"
                            }`}
                        />
                        <span className="text-white text-sm">
                          {isInPosition ? "Correct Position" : "Adjust Position"}
                        </span>
                      </div>
                      <Button variant="ghost" size="sm" onClick={resetCounters} className="text-white">
                        <RotateCcw className="h-4 w-4 mr-1" />
                        Reset
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Exercise Selection & Stats */}
        <div className="space-y-6">
          {/* Exercise Selector */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Select Exercise
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="strength" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="strength">
                    <Dumbbell className="h-4 w-4 mr-2" />
                    Strength
                  </TabsTrigger>
                  <TabsTrigger value="yoga">
                    <PersonStanding className="h-4 w-4 mr-2" />
                    Yoga
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="strength" className="space-y-2 mt-4">
                  {exercises
                    .filter((e) => e.category === "strength")
                    .map((exercise) => (
                      <Button
                        key={exercise.id}
                        variant={selectedExercise === exercise.id ? "default" : "outline"}
                        className="w-full justify-start"
                        onClick={() => handleExerciseChange(exercise.id)}
                      >
                        {exercise.icon}
                        <span className="ml-2">{exercise.name}</span>
                        <Badge variant="secondary" className="ml-auto">
                          {exercise.type === "reps" ? "Reps" : "Time"}
                        </Badge>
                      </Button>
                    ))}
                </TabsContent>
                <TabsContent value="yoga" className="space-y-2 mt-4">
                  {exercises
                    .filter((e) => e.category === "yoga")
                    .map((exercise) => (
                      <Button
                        key={exercise.id}
                        variant={selectedExercise === exercise.id ? "default" : "outline"}
                        className="w-full justify-start"
                        onClick={() => handleExerciseChange(exercise.id)}
                      >
                        {exercise.icon}
                        <span className="ml-2">{exercise.name}</span>
                        <Badge variant="secondary" className="ml-auto">
                          Time
                        </Badge>
                      </Button>
                    ))}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Current Exercise Stats */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                {currentExercise.type === "reps" ? (
                  <Dumbbell className="h-5 w-5" />
                ) : (
                  <Timer className="h-5 w-5" />
                )}
                Current Exercise
              </CardTitle>
              <CardDescription>{currentExercise.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-4">
                <p className="text-5xl font-bold text-primary">
                  {currentExercise.type === "reps" ? repCount : formatTime(holdTime)}
                </p>
                <p className="text-muted-foreground mt-2">
                  {currentExercise.type === "reps" ? "Repetitions" : "Hold Duration"}
                </p>
              </div>
              {currentExercise.type === "time" && (
                <div className="mt-4">
                  <div className="flex justify-between text-sm mb-2">
                    <span>Position Status</span>
                    <span>{isInPosition ? "Holding" : "Not in position"}</span>
                  </div>
                  <Progress value={isInPosition ? 100 : 0} className="h-2" />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Session Summary */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5" />
                Session Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-secondary rounded-lg">
                  <p className="text-2xl font-bold">{sessionStats.totalReps + repCount}</p>
                  <p className="text-xs text-muted-foreground">Total Reps</p>
                </div>
                <div className="text-center p-3 bg-secondary rounded-lg">
                  <p className="text-2xl font-bold">{formatTime(sessionStats.totalTime + holdTime)}</p>
                  <p className="text-xs text-muted-foreground">Total Time</p>
                </div>
                <div className="text-center p-3 bg-secondary rounded-lg">
                  <p className="text-2xl font-bold">
                    {[...sessionStats.exercisesCompleted, selectedExercise].filter((item, index, arr) => arr.indexOf(item) === index).length}
                  </p>
                  <p className="text-xs text-muted-foreground">Exercises</p>
                </div>
                <div className="text-center p-3 bg-secondary rounded-lg">
                  <div className="flex items-center justify-center gap-1">
                    <Flame className="h-4 w-4 text-orange-500" />
                    <p className="text-2xl font-bold">
                      {sessionStats.caloriesBurned + Math.round(repCount * 0.5 + holdTime * 0.1)}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">Calories</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>How to Use</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-secondary rounded-lg">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-2">
                1
              </div>
              <p className="font-semibold">Select Exercise</p>
              <p className="text-sm text-muted-foreground">Choose from strength or yoga exercises</p>
            </div>
            <div className="text-center p-4 bg-secondary rounded-lg">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-2">
                2
              </div>
              <p className="font-semibold">Start Camera</p>
              <p className="text-sm text-muted-foreground">Allow camera access for tracking</p>
            </div>
            <div className="text-center p-4 bg-secondary rounded-lg">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-2">
                3
              </div>
              <p className="font-semibold">Begin Exercise</p>
              <p className="text-sm text-muted-foreground">Click Start and perform exercises</p>
            </div>
            <div className="text-center p-4 bg-secondary rounded-lg">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-2">
                4
              </div>
              <p className="font-semibold">Track Progress</p>
              <p className="text-sm text-muted-foreground">Watch your reps and time accumulate</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
