CREATE TABLE public.mission_templates (
 id text PRIMARY KEY,
 sort_order integer NOT NULL DEFAULT 0,
 title text NOT NULL,
 objective text NOT NULL,
 guidance text NOT NULL,
 dependencies text[] NOT NULL DEFAULT '{}',
 active boolean NOT NULL DEFAULT true,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mission_templates TO authenticated;
GRANT ALL ON public.mission_templates TO service_role;
ALTER TABLE public.mission_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY templates_read ON public.mission_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY templates_insert ON public.mission_templates FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY templates_update ON public.mission_templates FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY templates_delete ON public.mission_templates FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX mission_templates_order_idx ON public.mission_templates (sort_order, id);
INSERT INTO public.mission_templates (id, sort_order, title, objective, guidance) VALUES
('m01', 1, 'Analyse Du Profil', 'Understand the student''s complete situation and identify the most appropriate pathway.', 'Objective:
Understand the student''s complete situation and identify the most appropriate pathway.

Analyze:

- Nationality and country of residence
- Age
- Baccalaureate type and grades
- Academic background
- University studies
- Current degree
- Desired degree
- Desired specialization
- German and English levels
- Financial resources
- Preferred cities
- Desired intake
- Existing documents
- Personal constraints

Identify missing information, potential difficulties and inconsistencies.

Generate a personalized introduction.

Example:

"Bonjour Malek 👋
J''ai analysé ton profil. Tu souhaites poursuivre un Bachelor en informatique en Allemagne. Nous allons construire ensemble ton parcours."

Ask only necessary follow-up questions.

This mission establishes the initial personalized roadmap and remains continuously updated.'),
('m02', 2, 'Légalisation Des Documents', 'Help the student prepare officially legalized academic documents when required.', 'Objective:
Help the student prepare officially legalized academic documents when required.

For Tunisian students, consider relevant procedures involving:

- Ministère de l''Éducation
- Ministère des Affaires étrangères
- Other competent authorities depending on the document

Possible documents:

- Diplôme du baccalauréat
- Relevé de notes du baccalauréat
- Diplômes universitaires
- Relevés de notes universitaires
- Attestations de réussite

Ask:

"As-tu déjà légalisé tes documents scolaires ?"

[Oui, tous mes documents]
[Seulement une partie]
[Non, pas encore]
[Je ne sais pas]

Generate a personalized checklist based on the answer.

Explain where to go, which documents to bring, the procedure and verified costs.

Allow document uploads and administrative verification.

Skip documents that do not require legalization for the student''s intended procedure.'),
('m03', 3, 'Traduction Des Documents', 'Prepare translations accepted by the relevant institutions.', 'Objective:
Prepare translations accepted by the relevant institutions.

Identify documents requiring translation according to their original language and destination.

Explain:

- Which documents require translation
- Accepted translation languages
- Certified translator requirements
- Estimated processing time
- Verified costs when available

Ask:

"Tes documents sont-ils déjà traduits par un traducteur agréé ?"

Allow students to upload original and translated documents.

Create correction tasks if translations are incomplete or rejected.

Avoid requesting unnecessary translations.'),
('m04', 4, 'Vérification Anabin', 'Help students understand the recognition of their academic qualifications in Germany.', 'Objective:
Help students understand the recognition of their academic qualifications in Germany.

Analyze:

- Country of qualification
- Type of baccalaureate
- University name
- Degree name
- Academic specialization
- Previous higher education

Integrate the existing Headawey Anabin database and verification tools.

For Bachelor students:

Investigate the applicable university entrance qualification and potential academic conditions.

For Master students:

Investigate university recognition, degree information and relevant academic requirements.

Provide official Anabin references and PDFs when available.

Explain recognition statuses in simple language.

Do not automatically reject students when an institution or degree is missing from Anabin.

Request manual verification in uncertain cases.'),
('m05', 5, 'Apprentissage De L''Allemand', 'Create a personalized German language preparation plan.', 'Objective:
Create a personalized German language preparation plan.

Compare:

- Current language level
- Desired language level
- Target university requirements
- Available preparation time
- Student learning preferences

Generate relevant language milestones:

A1 → A2 → B1 → B2 → C1

Ask:

"Comment souhaites-tu poursuivre ton apprentissage de l''allemand ?"

[En Tunisie]
[En Allemagne]
[En ligne]
[Je ne sais pas encore]

Adapt recommendations according to the answer.

Skip levels already achieved.

Do not require German unnecessarily for programs taught in another language.'),
('m06', 6, 'Certification Linguistique', 'Help students obtain an accepted language certificate.', 'Objective:
Help students obtain an accepted language certificate.

Consider relevant examinations such as:

- Goethe
- TELC
- TestDaF
- DSH
- ÖSD
- IELTS
- TOEFL

Verify acceptance according to the target institution and procedure.

Ask:

"Possèdes-tu déjà un certificat officiel ?"

[Oui]
[Non]
[Mon examen est déjà réservé]
[J''attends mes résultats]

Generate subtasks for:

- Choosing an appropriate examination
- Finding an examination center
- Registration
- Preparation
- Examination date
- Receiving results
- Uploading the certificate

Adapt the journey if the student passes or fails.'),
('m07', 7, 'Recherche D''Universités', 'Find suitable universities and study programs.', 'Objective:
Find suitable universities and study programs.

Analyze:

- Academic eligibility
- Desired specialization
- Grades
- Language certificates
- Preferred cities
- Budget
- Semester availability
- Application deadlines
- Admission restrictions
- Bachelor or Master objectives

Integrate Headawey''s university search tools.

Present personalized recommendations with:

- University name
- Program name
- City
- Language requirements
- Admission requirements
- Application platform
- Application deadline
- Semester contribution
- Official program link

Explain why each program matches the student''s profile.

Allow students to save, compare and select universities.

Use verified university information only.'),
('m08', 8, 'Candidature Universitaire', 'Guide students through university applications.', 'Objective:
Guide students through university applications.

Identify the correct application procedure for every selected program:

- Direct university application
- Uni-assist
- VPD
- Other official application platforms

Generate separate application checklists for each university.

Possible subtasks:

- Create an application account
- Prepare academic documents
- Prepare CV
- Prepare motivation letter
- Upload certificates
- Request VPD
- Pay application fees
- Submit application
- Track application status
- Receive admission
- Analyze admission conditions

Track each application independently.

If an application is rejected, suggest relevant alternatives.

If admission is received, analyze whether it is conditional or unconditional and adjust future missions.'),
('m09', 9, 'Inscription À Une École De Langue', 'Help students register for an appropriate language course in Germany when relevant.', 'Objective:
Help students register for an appropriate language course in Germany when relevant.

Analyze:

- Current German level
- Desired German level
- Preferred city
- Available budget
- Desired starting date
- Course intensity
- Accommodation requirements
- Intended visa pathway

Recommend suitable language schools, including verified Headawey partners.

For each school display:

- Course duration
- Weekly teaching units
- Course price
- Registration fees
- Available starting dates
- Accommodation options
- Cancellation and refund conditions
- Registration requirements

Allow students to request registration assistance.

Use verified partner information and explain why each school is suitable.

Never prioritize a commercial partnership over the student''s actual needs.'),
('m10', 10, 'Recherche De Logement', 'Help students prepare accommodation in Germany.', 'Objective:
Help students prepare accommodation in Germany.

Ask:

"As-tu déjà trouvé un logement en Allemagne ?"

[Oui]
[Non]
[Je serai hébergé par quelqu''un]
[Mon école propose un logement]

Analyze:

- Destination city
- Monthly budget
- Arrival date
- Accommodation preferences

Present relevant options:

- WG
- Studentenwohnheim
- Private apartment
- Host family
- Language school accommodation
- Temporary accommodation

Generate subtasks for accommodation requests, contract review and required confirmations.

Provide warnings about suspicious offers and requests for unverified payments.'),
('m11', 11, 'Prise En Charge Financière', 'Determine the student''s appropriate financing pathway.', 'Objective:
Determine the student''s appropriate financing pathway.

Ask:

"Comment souhaites-tu financer tes études en Allemagne ?"

[Compte bloqué]
[Garant en Allemagne]
[Bourse]
[Autre financement]
[Je ne sais pas encore]

If the student selects a financial sponsor:

Investigate the applicable sponsorship procedure, including Verpflichtungserklärung when relevant.

Ask about existing official sponsorship documents and whether the sponsor has started the procedure.

Explain relevant verification of income, accommodation and financial capacity according to the competent authority.

If sponsorship is officially accepted and sufficient, mark alternative financing missions as unnecessary when applicable.

If sponsorship is insufficient or unavailable, recommend suitable alternatives.'),
('m12', 12, 'Ouverture Du Compte Bloqué', 'Guide students through the blocked account procedure when required.', 'Objective:
Guide students through the blocked account procedure when required.

Consider providers such as:

- Fintiba
- Expatrio
- Other eligible providers

Generate personalized subtasks:

1. Choose a provider.
2. Create an account.
3. Complete identity verification.
4. Obtain transfer instructions.
5. Prepare the required banking documents.
6. Complete the authorized transfer.
7. Receive the blocking confirmation.
8. Upload the confirmation.

Integrate verified Headawey partnership links when available.

Explain provider fees, required amounts and available alternatives using current verified information.

Never hardcode financial requirements.

Do not ask students to share passwords, banking credentials or verification codes.'),
('m13', 13, 'Attestation De Non-Boursier', 'Assist Tunisian students with the non-scholarship certificate when applicable to their financial or administrative procedure.', 'Objective:
Assist Tunisian students with the non-scholarship certificate when applicable to their financial or administrative procedure.

Consider the official BEST platform:

best.rnu.tn

Explain:

- Purpose of the certificate
- Eligibility
- Required documents
- Application procedure
- Request tracking
- Certificate collection
- Its connection with banking procedures

Ask:

"As-tu déjà obtenu ton attestation de non-boursier ?"

[Oui]
[Non]
[Demande en cours]

Activate this mission only when relevant to the student''s situation.'),
('m14', 14, 'Assurance Maladie', 'Help students obtain suitable health insurance.', 'Objective:
Help students obtain suitable health insurance.

Analyze:

- Age
- Student status
- Language course status
- University enrollment
- Expected arrival date
- Duration of stay
- Existing insurance

Consider relevant providers such as:

- Care Concept
- AOK
- TK
- Other appropriate insurance providers

Explain the difference between available insurance categories.

Recommend suitable options according to the student''s actual status and official requirements.

Generate registration and document collection subtasks.

Check that the planned coverage period is appropriate.'),
('m15', 15, 'Assurance Voyage', 'Identify whether additional travel or incoming insurance is needed.', 'Objective:
Identify whether additional travel or incoming insurance is needed.

Analyze existing insurance coverage, visa requirements, travel dates and potential gaps in coverage.

Explain:

- Required coverage period
- Applicable requirements
- Difference from long-term health insurance
- Required insurance confirmation

Avoid duplicate insurance recommendations when existing coverage is sufficient.'),
('m16', 16, 'Préparation Du Dossier De Visa', 'Generate a complete personalized visa preparation checklist.', 'Objective:
Generate a complete personalized visa preparation checklist.

Determine the relevant visa pathway according to the student''s actual project.

Possible documents include:

- Passport
- Application forms
- Biometric photos
- Academic documents
- Language certificates
- University admission
- Language course registration
- Financial proof
- Insurance certificates
- Motivation letter
- CV
- Accommodation information
- Other officially required documents');
