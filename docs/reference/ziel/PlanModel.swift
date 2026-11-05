import Foundation

/// Intensity class of a planned session (3-zone model, ENDUR-0011: z1 = 5-zone 1–2, z2 = 3, z3 = 4–5).
/// easy = z1 only · moderate = short z2 work (< 20 min) or normal strength · hard = any z3, z2 block ≥ 20 min,
/// or a HYROX simulation (ENDUR-0015 hard_definition).
enum Intensity: String, Codable, Sendable, CaseIterable { case easy, moderate, hard }

/// One dated entry of the full plan. `today()` is the entry for today's date (or a rest day).
struct PlannedSession: Identifiable, Hashable, Sendable {
    let id = UUID()
    var date: Date
    var week: Int                 // 1-based plan week (Monday–Sunday)
    var phase: String             // Base, Build, Peak, Taper, Race (day-precise: taper starts on taperStart)
    var sport: Sport
    var title: String
    var purpose: String
    var minutes: Int
    var intensity: Intensity
    var distanceKm: Double?       // runs (and pushes) only
    var isKey: Bool
    var isRace: Bool = false
    var isDownWeek: Bool = false
    var rpeTarget: ClosedRange<Int>
    var steps: [WorkoutStep]
    var ruleIds: [String]
    var isDouble = false          // second session of a double day (plan.double_days); easy only, validator-checked
    var alternatives: [String] = [] // at-home / shorter / no-pool versions (plan.session_alternatives)
    var timeHint: String? = nil   // when to do it (plan.session_time)
    var fuelBefore: String? = nil  // D-059 nutrition dimension (PlanCompleteness, behind plan.event_demand)
    var fuelDuring: String? = nil
    var fuelAfter: String? = nil
    var fuelLevel: String? = nil   // light · moderate · high · very high (daily carbohydrate band)
    var fuelRecipes: [FuelRecipeRef] = [] // falkemedia recipes for this session's fuel slots (PlanRecipes, behind plan.event_demand)
    var recoveryNote: String? = nil // D-059 recovery dimension
    var maxSetM: Int? = nil       // longest single swim in the session (swim.longest_continuous_m, triathlon)
    var templateId: String? = nil // session library template the session was built from (D-047, SessionLibrary)
    var sourceIds: [String] = []  // that template's kb_source ids (validator APP-SOURCED needs ≥ 1)
    var fallback = false          // no template fitted: the engine's hand-written session, counted per persona
    var fallbackNeed: String? = nil // what the missing template would be (kind · event · phase · level · populations)
    var athleteMoved = false      // placed on a day by the athlete's own change (chat, week view) or a confirmed preview (PlanAdjuster)
    var adjustNote: String? = nil // why the adjuster changed it ("Moved from Monday: business trip"), shown on the session

    /// Text a validator scans for content rules (title, purpose, step names and details, alternatives).
    var allText: String { ([title, purpose] + steps.flatMap { [$0.name, $0.detail] } + alternatives).joined(separator: " ") }

    /// A strength session or an easy session carrying a strength add-on (ENDUR-0045 exposure).
    var isStrengthExposure: Bool { sport == .strength || steps.contains { $0.name == "Strength add-on" } }
    /// Minutes of the strength add-on inside `minutes` (0 without one).
    var addOnMinutes: Int { steps.filter { $0.name == "Strength add-on" }.reduce(0) { $0 + $1.minutes } }
    /// A brick (bike then run/push), whatever the library calls it ("Brick: …", "Advanced brick …").
    var isBrick: Bool { title.lowercased().contains("brick") }

    func asSession() -> Session {
        Session(date: date, sport: sport, title: title, purpose: purpose, minutes: minutes, rpeTarget: rpeTarget,
                steps: steps, state: .planned, ruleIds: ruleIds, isKey: isKey, templateId: templateId, sourceIds: sourceIds,
                fuel: fuelLevel == nil ? nil : SessionFuel(before: fuelBefore ?? "", during: fuelDuring ?? "", after: fuelAfter ?? "",
                                                           level: fuelLevel ?? "", recovery: recoveryNote, recipes: fuelRecipes.map(\.title)))
    }
}

/// The engine's complete output: what the validator checks.
struct PlanSchedule: Sendable {
    let start: Date               // start of day of the plan's first day (today)
    let raceDate: Date            // start of day of the event
    let taperStart: Date          // first taper day (ENDUR-0009)
    let totalWeeks: Int
    let trainingDays: [Int]       // days the engine actually used (subset of the athlete's chosen days)
    let sessions: [PlannedSession]
    let phases: [Phase]
    var adjustment: AdjustmentInfo? = nil   // set by PlanAdjuster when stored schedule changes were applied
}

/// Numbers copied from the Endurance Planner and Fuel rule packs (Postgres `evidence_rule`), shared by the engine
/// and the validator so both read one source. Each constant names its rule.
enum PlanRules {
    /// Controlled evolution (D-058): the triathlon requirements path is off by default while it is tested; the Mac
    /// runner and Debug → "Triathlon planner v2" turn it on. Off = the engine as shipped on 3 Nov.
    nonisolated(unsafe) static var triathlonV2 = UserDefaults.standard.object(forKey: "plan.triathlon_v2") as? Bool ?? true   // on by default since 4 Nov (owner approved: testing → production)
    /// Step 1 of D-058: the plan follows the event demand table (event_demand.json). Off by default while tested.
    nonisolated(unsafe) static var eventDemand = UserDefaults.standard.object(forKey: "plan.event_demand") as? Bool ?? true   // on by default since 4 Nov (owner approved: testing → production)
    /// Living capacity and weekly feedback loop (D-060, steps 2–3): what the athlete has done reshapes the next 7 days.
    nonisolated(unsafe) static var livingCapacity = UserDefaults.standard.object(forKey: "plan.living_capacity") as? Bool ?? true   // on by default since 4 Nov (owner approved: testing → production)
    static let spikeCapRatio = 1.1                 // ENDUR-0001 max_ratio vs longest_30d_same_sport
    static let spikeWindowDays = 30                // ENDUR-0001 "30-day longest"
    static let noviceRunFloorKm = 3.0              // ENDUR-0029 week1_run_km_max / ENDUR-0028 walk–run start
    static let durationBaselineDays = 7            // non-run sports: no recorded history, week 1 sets the baseline
    static let hardDurationMin = 90                // ENDUR-0015 hard_definition.duration_min_over
    static let taperVolumeCut = 0.41...0.60        // ENDUR-0008 volume_reduction
    static let downWeekCut = 0.25...0.35           // ENDUR-0004 down_week_volume_reduction
    static let noHardDaysBeforeRace = 4            // ENDUR-0010 last_key_session_days_before [5, 7]
    static let youthGrowthMax = 0.05               // ENDUR-0043 weekly_progression_max
    static let mastersGrowthMax = 0.07             // ENDUR-0044 weekly_progression_max [0.05, 0.07]
    static let adultGrowthMax = 0.10               // ENDUR-0003 max_ratio 1.1
    static let postpartumNoImpactMonths = 3        // onboarding gate; hold list from SAFE-0019

    static let calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.firstWeekday = 2
        c.timeZone = .current
        return c
    }()

    static func day(_ d: Date) -> Date { calendar.startOfDay(for: d) }
    static func add(_ days: Int, to d: Date) -> Date { calendar.date(byAdding: .day, value: days, to: d)! }
    /// Whole days between local midnights (rounding absorbs 23/25-hour DST days). Integer maths keeps the engine fast.
    static func dayNumber(_ d: Date) -> Int { Int((day(d).timeIntervalSinceReferenceDate / 86_400).rounded()) }
    static func days(from a: Date, to b: Date) -> Int { dayNumber(b) - dayNumber(a) }
    /// 0 = Monday … 6 = Sunday.
    static func weekday(_ d: Date) -> Int { (calendar.component(.weekday, from: d) + 5) % 7 }
    static func monday(of d: Date) -> Date { add(-weekday(d), to: day(d)) }

    enum Level: String, Sendable { case beginner, intermediate, advanced }

    static func level(_ p: AthleteProfile) -> Level {
        if p.trainingNow.hasPrefix("Not") || p.trainingNow.hasPrefix("1") || p.longestRunKm < 5 { return .beginner }
        if p.trainingNow.hasPrefix("5") && p.longestRunKm >= 15 { return .advanced }
        return .intermediate
    }

    static func age(_ p: AthleteProfile, at d: Date) -> Int { calendar.component(.year, from: d) - p.birthYear }
    static func isYouth(_ age: Int) -> Bool { age < 18 }
    static func isMasters(_ age: Int) -> Bool { age >= 50 }

    /// ENDUR-0023 min_gap_days: 1 by default, 2 for masters 50+ (also ENDUR-0044: 48 h at 50–64, 72 h at 65+).
    /// Two hard days must be more than this many days apart.
    static func minHardGapDays(age: Int) -> Int { isMasters(age) ? 2 : 1 }

    /// Rest-day minimum → most training days a week: 2 rest days for youth (ENDUR-0043) and masters (ENDUR-0044),
    /// 1 otherwise (ENDUR-0022).
    static func maxTrainingDays(age: Int) -> Int { isYouth(age) || isMasters(age) ? 5 : 6 }

    static func growthMax(age: Int) -> (Double, String) {
        if isYouth(age) { return (youthGrowthMax, "ENDUR-0043") }
        if isMasters(age) { return (mastersGrowthMax, "ENDUR-0044") }
        return (adultGrowthMax, "ENDUR-0003")
    }

    static func paceMinPerKm(_ l: Level) -> Double {
        switch l { case .beginner: 7.0; case .intermediate: 6.5; case .advanced: 5.75 }
    }

    /// Cycling event: the onboarding slider asks for the longest ride in km, stored in `longestRunKm`.
    static func rideSpeedKmh(_ l: Level) -> Double { l == .beginner ? 20 : l == .intermediate ? 24 : 28 }
    /// Triathletes: bike.comfortable_ride_km seeds the bike spike cap the same way (plan.weekly_volume).
    static func longestRideMinutes(_ p: AthleteProfile, context c: AthleteContext = .empty) -> Double? {
        // Living capacity: a ride she has done in the last 14 days counts when it is longer than what she said.
        if livingCapacity, let done = c.longestRideDoneMin, done > 0, ["Sprint triathlon", "Olympic triathlon", "Cycling event"].contains(p.event) {
            return max(said(p, c) ?? 0, done)
        }
        return said(p, c)
    }
    private static func said(_ p: AthleteProfile, _ c: AthleteContext) -> Double? {
        if (p.event == "Sprint triathlon" || p.event == "Olympic triathlon"), let km = c.bikeComfortableKm { return km / rideSpeedKmh(level(p)) * 60 }
        guard p.event == "Cycling event", p.longestRunKm > 0 else { return nil }
        return p.longestRunKm / rideSpeedKmh(level(p)) * 60
    }

    /// Recreational finish-time estimate, used only to pick the ENDUR-0009 taper band.
    static func eventDurationHours(_ event: String, level: Level) -> Double {
        let pace = paceMinPerKm(level)
        switch event {
        case "Marathon": return 42.2 * pace / 60
        case "Half marathon": return 21.1 * pace / 60
        case "10K": return 10 * pace / 60
        case "5K": return 5 * pace / 60
        case "HYROX": return level == .advanced ? 1.2 : 1.5
        case "Sprint triathlon": return 1.5
        case "Olympic triathlon": return 2.8
        case "Cycling event": return 3.0
        default: return 1.5
        }
    }

    /// ENDUR-0009 bands: ≤ 1 h → 7–10 days, ≤ 3 h → 10–14 days, > 3 h → 14–21 days.
    static func taperBand(hours: Double) -> ClosedRange<Int> {
        hours <= 1 ? 7...10 : hours <= 3 ? 10...14 : 14...21
    }

    /// ENDUR-0009 beginner_bias "upper"; others take the middle of the band.
    static func taperDays(_ event: String, level: Level) -> Int {
        let b = taperBand(hours: eventDurationHours(event, level: level))
        return level == .beginner ? b.upperBound : (b.lowerBound + b.upperBound) / 2
    }

    /// Shortest sensible build (weeks from today to the event) by event and level (product rule, needs review):
    /// below it the plan warns in Goal.note and keeps the taper short instead of eating the build.
    static func minBuildWeeks(_ event: String, level: Level) -> Int {
        let i = level == .beginner ? 0 : level == .intermediate ? 1 : 2
        let table: [String: [Int]] = ["Marathon": [16, 12, 8], "Half marathon": [10, 8, 6], "10K": [6, 4, 3], "5K": [4, 3, 2],
                                      "HYROX": [8, 6, 4], "Sprint triathlon": [8, 6, 4], "Olympic triathlon": [12, 10, 6], "Cycling event": [6, 4, 3]]
        return table[event]?[i] ?? 4
    }

    /// Fewer days to the event than the minimum build.
    static func shortBuild(_ p: AthleteProfile, availableDays: Int) -> Bool {
        availableDays < minBuildWeeks(p.event, level: level(p)) * 7
    }

    /// ENDUR-0009 taper length, but on a build shorter than the minimum the taper takes at most a quarter of the
    /// plan (at least 7 days, or the whole plan when it is shorter): never a 3-week taper on a 5-week plan.
    static func taperDays(_ p: AthleteProfile, availableDays: Int) -> Int {
        let d = taperDays(p.event, level: level(p))
        guard shortBuild(p, availableDays: availableDays) else { return d }
        return max(min(d, availableDays / 4), min(7, availableDays))
    }

    /// Taper lengths the validator accepts (ENDUR-0009 band, or the short-build range above).
    static func taperAccepted(_ p: AthleteProfile, availableDays: Int) -> ClosedRange<Int> {
        let band = taperBand(hours: eventDurationHours(p.event, level: level(p)))
        guard shortBuild(p, availableDays: availableDays) else { return band }
        let hi = max(min(band.upperBound, availableDays / 4), min(7, availableDays))
        return min(7, availableDays, hi)...hi
    }

    /// Taper weeks (calendar weeks touching the taper, race week excluded) at most this share of the peak week.
    static let taperWeekMaxShare = 0.70

    /// ENDUR-0015: a session is hard if its intensity is hard or it lasts more than 90 minutes.
    static func isHard(_ s: PlannedSession) -> Bool { s.intensity == .hard || s.minutes > hardDurationMin }

    static let postpartumNeed = "Pregnant or had a baby in the last year"
    static let injuryNeed = "An injury that still bothers me"
    static let wheelchairNeed = "Wheelchair user"
    static let lowVisionNeed = "Blind or low vision"
    static let prosthesisNeed = "Prosthesis or limb difference"
    static let diabetesNeed = "Diabetes"

    /// End of the no-running/no-impact window for a postpartum athlete (< 3 months since birth). Unknown months
    /// count as 0, the conservative reading. With the athlete's answers (PERS-0013, SAFE-0019): pregnant, or the pelvic
    /// floor not cleared / with symptoms → no impact for the whole plan; cleared → the months gate applies.
    static func postpartumNoImpactUntil(_ p: AthleteProfile, start: Date, context c: AthleteContext = .empty) -> Date? {
        guard p.needs.contains(postpartumNeed) else { return nil }
        if c.pregnant || c.pelvicFloorNoImpact { return .distantFuture }
        let months = p.postpartumMonths ?? 0
        guard months < postpartumNoImpactMonths else { return nil }
        return calendar.date(byAdding: .month, value: postpartumNoImpactMonths - months, to: day(start))
    }
}

/// Rolling 30-day maximum used for the ENDUR-0001 spike cap. Entries count for sessions 0…29 days after them
/// (an entry dated on the plan's first day stands for the athlete's reported longest run).
struct RollingMax: Sendable {
    private(set) var entries: [(day: Int, value: Double)] = []
    mutating func record(_ value: Double, on date: Date) { entries.append((PlanRules.dayNumber(date), value)) }
    /// Query before recording the session itself; only the plan-start entry can share its date.
    func max(before date: Date) -> Double? {
        let today = PlanRules.dayNumber(date)
        var best: Double?
        for e in entries where today - e.day >= 0 && today - e.day < PlanRules.spikeWindowDays { best = Swift.max(best ?? e.value, e.value) }
        return best
    }
}
