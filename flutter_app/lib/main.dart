import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const NiloPortfolioNativeApp());
}

class NiloPortfolioNativeApp extends StatelessWidget {
  const NiloPortfolioNativeApp({super.key});

  static const Color oledBlack = Color(0xFF000000);
  static const Color oledSurface = Color(0xFF080B14);
  static const Color accentCyan = Color(0xFF06B6D4);
  static const Color accentAmber = Color(0xFFF59E0B);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Nilo Rosales — Portfolio & APK Hub',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: oledBlack,
        primaryColor: accentCyan,
        colorScheme: const ColorScheme.dark(
          primary: accentCyan,
          secondary: accentAmber,
          surface: oledSurface,
        ),
      ),
      home: const PortfolioHomeScreen(),
    );
  }
}

class ProjectItem {
  final String id;
  final String title;
  final String platform;
  final String summary;
  final String techStack;
  final String apkVersion;
  final String apkSize;
  final String webUrl;

  const ProjectItem({
    required this.id,
    required this.title,
    required this.platform,
    required this.summary,
    required this.techStack,
    required this.apkVersion,
    required this.apkSize,
    required this.webUrl,
  });
}

class PortfolioHomeScreen extends StatefulWidget {
  const PortfolioHomeScreen({super.key});

  @override
  State<PortfolioHomeScreen> createState() => _PortfolioHomeScreenState();
}

class _PortfolioHomeScreenState extends State<PortfolioHomeScreen> {
  String fullName = 'Nilo Rosales';
  String career = 'Ingeniería de Software con Inteligencia Artificial';
  String bio =
      'Desarrollador Full-Stack & Mobile especializado en aplicaciones en tiempo real, reconocimiento facial con IA y plataformas de streaming colaborativo.';

  final List<ProjectItem> projects = const [
    ProjectItem(
      id: 'zynlo',
      title: 'Zynlo — Red Social & Salas de Películas',
      platform: 'Web + APK Móvil',
      summary:
          'Mini red social estilo Facebook con mensajería tipo Messenger y salas sincronizadas para ver películas con amigos usando YouTube.',
      techStack: 'React · Node.js · TypeScript · YouTube API · WebSockets',
      apkVersion: 'v1.8.0-release',
      apkSize: '34.6 MB',
      webUrl: 'https://zynlo.nilorosales.dev',
    ),
    ProjectItem(
      id: 'asistencia-docente',
      title: 'Control de Asistencia Docente con Reconocimiento Facial',
      platform: 'Sistema Web + IA',
      summary:
          'Desarrollado en Laravel 12 con Face API. Panel admin para director (docentes, horarios, noticias) y portal docente de asistencias.',
      techStack: 'Laravel 12 · Face API · PHP 8.3 · MySQL',
      apkVersion: 'Web Cloud v2.1',
      apkSize: 'PWA',
      webUrl: 'https://asistencia-facial.nilorosales.dev',
    ),
    ProjectItem(
      id: 'nillink',
      title: 'NilLink — Mensajería en Tiempo Real & Gemini AI',
      platform: 'Web + APK Móvil',
      summary:
          'App web y móvil estilo WhatsApp en tiempo real con chatbot Google Gemini integrado, estados, grupos, perfiles animados y llamadas grupales.',
      techStack: 'Node.js · React · TypeScript · Google Gemini API · WebRTC',
      apkVersion: 'v3.2.1-arm64',
      apkSize: '52.8 MB',
      webUrl: 'https://nillink.nilorosales.dev',
    ),
    ProjectItem(
      id: 'nilview',
      title: 'NilView — Plataforma Multiplataforma de Streaming Sincronizado y Cine Social en Vivo',
      platform: 'App Móvil Flutter 3 + Web Next.js 15',
      summary:
          'Ecosistema en producción (nilview.lat) compuesto por Web PWA (Next.js 15 + React 19) y App Nativa Android (Flutter 3 Dart 3 a 60/120 FPS) sincronizadas en tiempo real (<200ms) con Supabase Broadcast P2P, WebRTC LiveKit (<150ms), IA (@nilai / @nilbot) y Push FCM HTTP v1 + VAPID.',
      techStack:
          'Next.js 15 · Flutter 3 & Dart 3 · Supabase PostgreSQL RLS · LiveKit WebRTC · FCM HTTP v1 · Nil-AI',
      apkVersion: 'v4.2.0-pro-flutter3',
      apkSize: '61.4 MB',
      webUrl: 'https://nilview.lat',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: NiloPortfolioNativeApp.oledBlack,
        title: Text(
          fullName,
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
        ),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: NiloPortfolioNativeApp.oledSurface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Colors.white12),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  career,
                  style: const TextStyle(
                    color: NiloPortfolioNativeApp.accentCyan,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  fullName,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 28,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  bio,
                  style: const TextStyle(color: Colors.white70, fontSize: 14),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),
          const Text(
            '01. Proyectos Freelance, APKs y Webs',
            style: TextStyle(
              color: NiloPortfolioNativeApp.accentCyan,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          ...projects.map(
            (project) => Container(
              key: ValueKey(project.id),
              margin: const EdgeInsets.only(bottom: 16),
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: NiloPortfolioNativeApp.oledSurface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.white12),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${project.platform} · ${project.apkVersion} · ${project.apkSize}',
                    style: const TextStyle(
                      color: NiloPortfolioNativeApp.accentAmber,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    project.title,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    project.summary,
                    style: const TextStyle(color: Colors.white70, fontSize: 13),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    project.techStack,
                    style: const TextStyle(
                      color: NiloPortfolioNativeApp.accentCyan,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
