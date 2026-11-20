export default {
  title: 'Benutzer',
  eyebrow: 'BENUTZERVERWALTUNG',
  description: 'Konten anzeigen und Benutzer im erlaubten Organisationsbereich erstellen.',
  create: 'Benutzer erstellen',
  organizationContext: 'Organisationskontext',
  allOrganizations: 'Alle Organisationen',
  selectedOrganization: 'Ausgewählte Organisation',
  ownOrganization: 'Ihre Organisation',
  invalidContext: 'Ungültige Filter',
  organizationHelp:
    'Mit einer bekannten Organisations-UUID filtern. Leer lassen für alle Organisationen. Ein Organisationsverzeichnis ist nicht verfügbar.',
  organizationPlaceholder: 'Organisations-UUID',
  emailExact: 'E-Mail-Adresse (exakte Übereinstimmung)',
  empty: 'Keine passenden Benutzer.',
  createDescription:
    'Erstellen Sie ein Konto mit einem Anfangspasswort und der ausgewählten Rolle.',
  createOrganizationHelp:
    'Wählen Sie den Eigentümer ausdrücklich. Der Benutzer wird in dieser Organisation erstellt.',
  submit: 'Konto erstellen',
  created: 'Benutzer {{email}} erstellt.',
  createdHelp:
    'Aktuelle Filter oder die Seite können das neue Konto ausblenden. Eigentümerorganisation:',
  emailConflict: 'Diese E-Mail-Adresse wird bereits verwendet.',
  organizationUnavailable: 'Die Eigentümerorganisation wurde nicht gefunden. Prüfen Sie die UUID.',
  accessChanged: 'Ihr Konto kann derzeit keine Benutzer erstellen.',
  profileTitle: 'Mein Profil',
  profileEyebrow: 'IHR KONTO',
  profileDescription: 'Ihre aktuellen Kontodaten zur Ansicht.',
  profileHelp: 'Die Identität wird beim Neuladen der Seite und bei der Rückkehr zum Tab bestätigt.',
} as const;
