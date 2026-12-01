import Foundation
import HealthKit
@preconcurrency import WorkoutKit

/// Puts a WOD's intervals in the Apple Watch's Workout app, as a HIIT workout. The iPhone cannot start it: the user
/// launches it on the watch, which then guides each step, vibrates at each change and records it in Santé.
enum MuscuWodWatch {
    struct Failure: LocalizedError {
        let errorDescription: String?
    }

    /// The scheduled plan's id, to remove it once the run is closed.
    static func schedule(_ wod: MuscuWod, now: Date = .now) async throws -> String {
        guard WorkoutScheduler.isSupported else { throw Failure(errorDescription: String(localized: "This iPhone can't send workouts to a watch.")) }
        guard let steps = wod.watchSteps, !steps.isEmpty else {
            throw Failure(errorDescription: String(localized: "Too many intervals for the watch: it takes 50 at most."))
        }
        let goals = steps.map { step in step.seconds.map { WorkoutKit.WorkoutGoal.time(Double($0), .seconds) } ?? .open }
        guard goals.allSatisfy({ CustomWorkout.supportsGoal($0, activity: .highIntensityIntervalTraining, location: .indoor) }) else {
            throw Failure(errorDescription: String(localized: "The watch doesn't take this workout."))
        }
        guard await AppleWorkoutTools.requestAccess() else {
            throw Failure(errorDescription: String(localized: "Allow Nuo to schedule workouts in Settings › Bot access."))
        }
        let block = IntervalBlock(steps: zip(steps, goals).map { step, goal in
            IntervalStep(step.work ? .work : .recovery, step: WorkoutKit.WorkoutStep(goal: goal, displayName: step.name))
        }, iterations: 1)
        let workout = CustomWorkout(activity: .highIntensityIntervalTraining, location: .indoor, displayName: wod.name, blocks: [block])
        let plan = WorkoutPlan(.custom(workout))
        await WorkoutScheduler.shared.schedule(plan, at: AppleWorkoutTools.dateComponents(now))
        guard await WorkoutScheduler.shared.scheduledWorkouts.contains(where: { $0.plan.id == plan.id }) else {
            throw Failure(errorDescription: String(localized: "The watch didn't take the workout: open the Fitness app once, then try again."))
        }
        return plan.id.uuidString
    }

    /// A run closed: its plan leaves the watch's list.
    static func remove(_ id: String) async {
        for scheduled in await WorkoutScheduler.shared.scheduledWorkouts where scheduled.plan.id.uuidString == id {
            await WorkoutScheduler.shared.remove(scheduled.plan, at: scheduled.date)
        }
    }
}
