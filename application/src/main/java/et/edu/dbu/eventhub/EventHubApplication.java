package et.edu.dbu.eventhub;

import et.edu.dbu.eventhub.model.*;
import et.edu.dbu.eventhub.repository.*;
import et.edu.dbu.eventhub.service.ClerkAuthService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

import java.util.List;

@SpringBootApplication
public class EventHubApplication {

    public static void main(String[] args) {
        SpringApplication.run(EventHubApplication.class, args);
    }

    @Bean
    CommandLineRunner seedDatabase(
            CampusEventRepository eventRepo,
            TicketRepository ticketRepo,
            CertificateRepository certRepo,
            OrganizerApplicationRepository appRepo,
            GovernanceLogRepository logRepo,
            UserAccountRepository userRepo) {
        return args -> {
            try {
                if (eventRepo.count() == 0) {
                eventRepo.saveAll(List.of(
                        makeEvent(
                                "evt-robotics-lab",
                                "Autonomous Robotics & Drone Engineering Lab",
                                "Robotics & Engineering",
                                "Design, assemble, and program autonomous line-following rovers and quadcopter flight controllers with live arena trials.",
                                "Join the Mechatronics & Robotics Society for a full-day applied laboratory session covering embedded sensing, Python computer vision, and autonomous rover navigation inside the Engineering Complex.",
                                "2026-12-15",
                                "10:00 – 16:00",
                                "Engineering Complex, Robotics Bay B2",
                                "CS Building & Innovation Hub",
                                "Mechatronics & Robotics Society",
                                "robotics@dbu.edu.et",
                                "College of Engineering",
                                75, 54, 0, 0,
                                "https://www.dbu.edu.et/img/blog/photo_2026-07-04_18-18-38-905621.jpg",
                                "approved", "2026-12-01", true,
                                List.of("Hardware microcontroller kits provided per team", "Live autonomous rover obstacle trials", "Verified DBU Digital Certificate upon completion")
                        ),
                        makeEvent(
                                "evt-science-week",
                                "DBU Annual Science & Innovation Week 2026",
                                "Science & Research",
                                "Research presentations, green microgrid demonstrations, poster sessions, and guest lectures from leading Ethiopian scientists.",
                                "Debre Birhan University's flagship academic gathering brings together 18 departments for three days of peer-reviewed student research, renewable highland energy prototypes, and keynote panels.",
                                "2026-12-18",
                                "08:00 – 17:00",
                                "Main Auditorium & Research Courtyard",
                                "Main Auditorium",
                                "Office of Research & Academic Affairs",
                                "research@dbu.edu.et",
                                "Academic Affairs",
                                500, 342, 0, 0,
                                "https://www.dbu.edu.et/img/blog/797672422_1423631766397218_6977182206037746167_n__981528.jpeg",
                                "approved", "2026-11-28", true,
                                List.of("18 academic departments exhibiting prototypes", "Highland solar microgrid live showcase", "Keynote symposium with Ethiopian research fellows")
                        ),
                        makeEvent(
                                "evt-fintech-hackathon",
                                "DBU Golden 36-Hour FinTech Hackathon",
                                "Hackathons",
                                "Build next-generation financial inclusion tools, campus micro-savings apps, and agricultural supply-chain platforms in 36 hours.",
                                "Form cross-disciplinary teams of 3 to 5 builders and ship a working prototype in 36 hours inside the DBU Digital Library Innovation Wing with mentors from Addis Ababa technology studios.",
                                "2026-12-20",
                                "08:30 – 20:30",
                                "DBU Digital Library & Innovation Wing",
                                "Business School & Library",
                                "DBU Tech & AI Club",
                                "techclub@dbu.edu.et",
                                "College of Computing",
                                160, 128, 0, 0,
                                "https://www.dbu.edu.et/img/slider/518365379_774967708194799_5390986656376720492_n__834646.jpg",
                                "approved", "2026-12-03", true,
                                List.of("Mentorship from Addis Ababa fintech engineers", "Overnight workspace, refreshments, and high-speed fiber", "Seed prizes & verified Hackathon Builder certificates")
                        ),
                        makeEvent(
                                "evt-fullstack-bootcamp",
                                "Full-Stack Web & Applied AI Bootcamp",
                                "Technology & AI",
                                "A comprehensive 2-day workshop covering modern web architecture, Python AI workflows, and production deployment best practices.",
                                "Designed for beginner and intermediate student developers, this two-day practical studio guides participants from wireframes to deployed full-stack applications with Spring Boot APIs and modern UI architecture.",
                                "2026-12-21",
                                "10:00 – 16:30",
                                "Innovation Hub, Room 205",
                                "CS Building & Innovation Hub",
                                "DBU Tech & AI Club",
                                "techclub@dbu.edu.et",
                                "College of Computing",
                                60, 48, 0, 200,
                                "https://www.dbu.edu.et/img/slider/518365379_774967708194799_5390986656376720492_n__834646.jpg",
                                "approved", "2026-12-04", true,
                                List.of("Hands-on web, Spring Boot API, and Python ML modules", "Direct code review from senior alumni mentors", "Digital Certificate of Technical Completion")
                        ),
                        makeEvent(
                                "evt-cultural-night",
                                "Highland Cultural Night & Ethio-Jazz Showcase",
                                "Cultural Events",
                                "Celebrate the rich heritage of Debre Birhan with traditional coffee ceremonies, North Shewa poetry, and live Ethio-Jazz ensembles.",
                                "Gather under open highland skies at the Campus Amphitheater for an unforgettable evening celebrating Ethiopian cultural artistry, traditional bunna ceremonies, poetry recitals, and live brass ensembles.",
                                "2026-12-23",
                                "18:00 – 22:00",
                                "Campus Open Ground & Amphitheater",
                                "Campus Open Ground",
                                "Highland Arts & Literature Circle",
                                "arts@dbu.edu.et",
                                "Social Sciences & Humanities",
                                1000, 780, 0, 0,
                                "https://www.dbu.edu.et/img/blog/Cover__870118.jpg",
                                "approved", "2026-12-02", true,
                                List.of("Live Ethio-Jazz & acoustic ensemble stage", "Amharic & English spoken word poetry slam", "Traditional North Shewa coffee ceremony pavilion")
                        ),
                        makeEvent(
                                "evt-startup-pitch",
                                "Entrepreneurship & Startup Venture Pitch",
                                "Business & Entrepreneurship",
                                "Present your startup idea to a panel of experienced Ethiopian founders and investors. Top teams win seed funding and mentorship.",
                                "The DBU Founders & Venture Hub invites student founders from all departments to pitch scalable ventures addressing agriculture, health, logistics, and campus services.",
                                "2026-12-25",
                                "14:00 – 18:00",
                                "Business School Auditorium",
                                "Business School & Library",
                                "DBU Founders & Venture Hub",
                                "founders@dbu.edu.et",
                                "Business & Economics",
                                200, 152, 0, 50,
                                "https://www.dbu.edu.et/img/blog/01-(21)-888855__137086.jpg",
                                "approved", "2026-12-05", true,
                                List.of("10 student startup pitches with live investor Q&A", "1-on-1 resume reviews and internship recruiter booths", "Verified entrepreneurship seminar certificate")
                        )
                ));
            }

            if (ticketRepo.count() == 0) {
                Ticket t1 = new Ticket();
                t1.setId("DBU-2026-4819");
                t1.setEventId("evt-robotics-lab");
                t1.setEventTitle("Autonomous Robotics & Drone Engineering Lab");
                t1.setEventCategory("Robotics & Engineering");
                t1.setEventDate("2026-12-15");
                t1.setEventTime("10:00 – 16:00");
                t1.setVenue("Engineering Complex, Robotics Bay B2");
                t1.setStudentId("stu-dbu-001");
                t1.setStudentName("Abebe Kebede");
                t1.setStudentEmail("abebe.kebede@dbu.edu.et");
                t1.setStudentDepartment("Computer Science");
                t1.setIssuedAt("2026-12-08T10:15:00Z");
                t1.setStatus("valid");

                Ticket t2 = new Ticket();
                t2.setId("DBU-2026-7304");
                t2.setEventId("evt-fintech-hackathon");
                t2.setEventTitle("DBU Golden 36-Hour FinTech Hackathon");
                t2.setEventCategory("Hackathons");
                t2.setEventDate("2026-12-20");
                t2.setEventTime("08:30 – 20:30");
                t2.setVenue("DBU Digital Library & Innovation Wing");
                t2.setStudentId("stu-dbu-001");
                t2.setStudentName("Abebe Kebede");
                t2.setStudentEmail("abebe.kebede@dbu.edu.et");
                t2.setStudentDepartment("Computer Science");
                t2.setIssuedAt("2026-12-09T14:22:00Z");
                t2.setStatus("valid");

                ticketRepo.saveAll(List.of(t1, t2));
            }

            if (certRepo.count() == 0) {
                Certificate c1 = new Certificate();
                c1.setId("cert-dbu-2026-001");
                c1.setCertificateCode("CERT-DBU-2026-8841");
                c1.setTitle("Certificate of Technical Participation");
                c1.setEventId("sample-dbu-hackathon");
                c1.setEventName("DBU Highland 24-Hour Code & AI Hackathon");
                c1.setEventDescription("24-hour intensive campus software prototyping and AI engineering sprint.");
                c1.setEventDate("2026-12-08");
                c1.setCompletionDate("2026-12-10");
                c1.setRecipientName("Abebe Kebede");
                c1.setRecipientEmail("abebe.kebede@dbu.edu.et");
                c1.setRecipientUniversityId("DBU/1408/16");
                c1.setRecipientDepartment("Software Engineering, Debre Birhan University");
                c1.setTicketId("DBU-2026-7304");
                c1.setOrganizerName("DBU Computer Science Club");
                c1.setSignatoryName("Dr. Dawit Tesfaye");
                c1.setSignatoryTitle("Dean of Student Affairs · DBU");
                c1.setTemplateId("classic-crest");
                c1.setIncludedFields("fullName,universityId,department");
                c1.setIssueDate("2026-12-10");
                c1.setIssuer("DBU Computer Science Club & Office of Student Affairs");
                c1.setVerificationStatus("verified");
                c1.setHoursCompleted(12);

                Certificate c2 = new Certificate();
                c2.setId("cert-dbu-2026-002");
                c2.setCertificateCode("CERT-DBU-2026-5109");
                c2.setTitle("Certificate of Innovation Excellence");
                c2.setEventId("sample-science-expo");
                c2.setEventName("DBU Highland Science & Innovation Symposium");
                c2.setEventDescription("Annual university science showcase and peer-reviewed research colloquium.");
                c2.setEventDate("2026-11-17");
                c2.setCompletionDate("2026-11-18");
                c2.setRecipientName("Abebe Kebede");
                c2.setRecipientEmail("abebe.kebede@dbu.edu.et");
                c2.setRecipientUniversityId("DBU/1408/16");
                c2.setRecipientDepartment("Software Engineering, Debre Birhan University");
                c2.setTicketId("DBU-2026-4819");
                c2.setOrganizerName("DBU Research & Innovation Directorate");
                c2.setSignatoryName("Dr. Tesfaye Hailu");
                c2.setSignatoryTitle("Director of Research · DBU");
                c2.setTemplateId("modern-blue");
                c2.setIncludedFields("fullName,universityId,department");
                c2.setIssueDate("2026-11-18");
                c2.setIssuer("DBU Research & Innovation Directorate");
                c2.setVerificationStatus("verified");
                c2.setHoursCompleted(6);

                certRepo.saveAll(List.of(c1, c2));
            }

            if (appRepo.count() == 0) {
                appRepo.saveAll(List.of(
                        makeApp("app-1", "Mekdes Tadesse", "mekdes.t@dbu.edu.et", "DBU Women in Tech Chapter", "College of Computing", "2026-12-09", "pending"),
                        makeApp("app-2", "Yonas Alemu", "yonas.a@dbu.edu.et", "Highland Green Energy Society", "College of Engineering", "2026-12-10", "pending"),
                        makeApp("app-3", "Sara Mohammed", "sara.mohammed@dbu.edu.et", "DBU Computer Science Club", "College of Computing", "2026-11-28", "approved")
                ));
            }

            if (logRepo.count() == 0) {
                logRepo.saveAll(List.of(
                        new GovernanceLog("log-1", "Approved organizer chapter: DBU Computer Science Club", "Dr. Tesfaye Hailu", "Dec 10, 09:15"),
                        new GovernanceLog("log-2", "Verified venue allocation for Main Auditorium & Research Courtyard", "Student Affairs Desk", "Dec 09, 16:40"),
                        new GovernanceLog("log-3", "Issued 148 QR passes for DBU Highland Hackathon (Sample)", "EventHub Core", "Dec 09, 11:05")
                ));
            }

            List<UserAccount> defaultAccounts = List.of(
                    // 3 Default Accounts (1 Student, 1 Vendor, 1 Admin) — password: 1212
                    makeUser("usr-student-1", "Abebe Kebede", "abebe.kebede@dbu.edu.et", "student", "user", "Computer Science", "DBU/1408/16", "1212"),
                    makeUser("usr-vendor-1", "Sara Mohammed", "sara.mohammed@dbu.edu.et", "organizer", "vendor", "DBU Founders & Venture Hub", "DBU/VND/024", "1212"),
                    makeUser("usr-admin-1", "Dr. Dawit Tesfaye", "dawit.tesfaye@dbu.edu.et", "admin", "admin", "Office of Student Affairs", "DBU/ADM/001", "1212")
            );
            String defaultHash = ClerkAuthService.hashPassword("1212");
            for (UserAccount account : defaultAccounts) {
                var existing = userRepo.findByEmailIgnoreCase(account.getEmail());
                if (existing.isEmpty()) {
                    userRepo.save(account);
                } else {
                    UserAccount u = existing.get();
                    if (!defaultHash.equals(u.getPasswordHash())) {
                        u.setPasswordHash(defaultHash);
                        userRepo.save(u);
                    }
                }
            }
            } catch (Exception ex) {
                System.err.println("Database seed check skipped during startup: " + ex.getMessage());
            }
        };
    }

    private static CampusEvent makeEvent(
            String id, String title, String category, String description, String longDescription,
            String date, String time, String location, String venueZone, String organizer,
            String organizerEmail, String organizerDepartment, int capacity, int registeredCount,
            int attendedCount, int priceEtb, String image, String status, String createdAt,
            boolean isSampleData, List<String> highlights) {
        CampusEvent e = new CampusEvent();
        e.setId(id);
        e.setTitle(title);
        e.setCategory(category);
        e.setDescription(description);
        e.setLongDescription(longDescription);
        e.setDate(date);
        e.setTime(time);
        e.setLocation(location);
        e.setVenueZone(venueZone);
        e.setOrganizer(organizer);
        e.setOrganizerEmail(organizerEmail);
        e.setOrganizerDepartment(organizerDepartment);
        e.setCapacity(capacity);
        e.setRegisteredCount(registeredCount);
        e.setAttendedCount(attendedCount);
        e.setPriceEtb(priceEtb);
        e.setImage(image);
        e.setStatus(status);
        e.setCreatedAt(createdAt);
        e.setIsSampleData(isSampleData);
        e.setHighlights(highlights);
        return e;
    }

    private static OrganizerApplication makeApp(
            String id, String name, String email, String org, String college, String date, String status) {
        OrganizerApplication a = new OrganizerApplication();
        a.setId(id);
        a.setApplicantName(name);
        a.setApplicantEmail(email);
        a.setOrganizationName(org);
        a.setCollege(college);
        a.setSubmittedAt(date);
        a.setStatus(status);
        return a;
    }

    private static UserAccount makeUser(
            String id, String name, String email, String role, String group,
            String department, String idNumber, String rawPassword) {
        UserAccount u = new UserAccount();
        u.setId(id);
        u.setName(name);
        u.setEmail(email);
        u.setRole(role);
        u.setAccountGroup(group);
        u.setDepartment(department);
        u.setStudentIdNumber(idNumber);
        u.setAuthProvider("local");
        u.setPasswordHash(ClerkAuthService.hashPassword(rawPassword));
        u.setCreatedAt("2026-12-01T08:00:00Z");
        return u;
    }
}
