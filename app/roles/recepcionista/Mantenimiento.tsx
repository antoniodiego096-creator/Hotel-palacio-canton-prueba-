import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Dimensions,
} from "react-native";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { db, auth } from "../../../firebase/config";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  onSnapshot,
  Timestamp,
} from "firebase/firestore";

const { width } = Dimensions.get('window');

interface Reporte {
  id: string;
  habitacion: string;
  descripcion: string;
  estado: string;
  prioridad?: string;
  creadoPor: string;
  fechaCreacion: any;
  fechaCierre?: any;
  tipoProblema?: string;
}

interface Habitacion {
  id: string;
  number: string;
  status: string;
}

export default function ReportesMantenimiento() {
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [habitaciones, setHabitaciones] = useState<Habitacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    habitacion: "",
    descripcion: "",
    prioridad: "media",
    tipoProblema: "general"
  });

  // Cargar datos al iniciar
  useEffect(() => {
    cargarDatos();

    const unsubscribe = onSnapshot(collection(db, "reportesMantenimiento"), () => {
      cargarReportes();
    });

    return () => unsubscribe();
  }, []);

  const cargarDatos = async () => {
    setLoading(true);
    await Promise.all([cargarHabitaciones(), cargarReportes()]);
    setLoading(false);
  };

  const cargarHabitaciones = async () => {
    try {
      const snapshot = await getDocs(collection(db, "rooms"));
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Habitacion[];
      setHabitaciones(data);
    } catch (error) {
      console.error("Error al cargar habitaciones:", error);
    }
  };

  const cargarReportes = async () => {
    try {
      const snapshot = await getDocs(collection(db, "reportesMantenimiento"));
      const data = snapshot.docs.map((doc) => {
        const docData = doc.data();
        return {
          id: doc.id,
          habitacion: docData.habitacion || "Sin especificar",
          descripcion: docData.descripcion || "Sin descripción",
          estado: docData.estado || "pendiente",
          prioridad: docData.prioridad || "media",
          tipoProblema: docData.tipoProblema || "general",
          creadoPor: docData.creadoPor || "Desconocido",
          fechaCreacion: docData.fechaCreacion,
          fechaCierre: docData.fechaCierre,
        } as Reporte;
      });

      // Ordenar por fecha (más recientes primero) y estado (pendientes primero)
      data.sort((a, b) => {
        if (a.estado !== b.estado) {
          return a.estado === "pendiente" ? -1 : 1;
        }
        const fechaA = a.fechaCreacion?.seconds || 0;
        const fechaB = b.fechaCreacion?.seconds || 0;
        return fechaB - fechaA;
      });

      setReportes(data);
    } catch (error) {
      console.error("Error al cargar reportes:", error);
      Alert.alert("Error", "No se pudieron cargar los reportes.");
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    cargarDatos().then(() => setRefreshing(false));
  };

  const crearReporte = async () => {
    if (!formData.habitacion || !formData.descripcion.trim()) {
      Alert.alert("Error", "Selecciona una habitación y describe el problema.");
      return;
    }

    try {
      const user = auth.currentUser;
      if (!user) return Alert.alert("Error", "No hay usuario autenticado.");

      await addDoc(collection(db, "reportesMantenimiento"), {
        habitacion: formData.habitacion,
        descripcion: formData.descripcion.trim(),
        prioridad: formData.prioridad,
        tipoProblema: formData.tipoProblema,
        creadoPor: user.uid,
        estado: "pendiente",
        fechaCreacion: Timestamp.now(),
      });

      // Reset form
      setFormData({
        habitacion: "",
        descripcion: "",
        prioridad: "media",
        tipoProblema: "general"
      });
      setShowForm(false);

      Alert.alert("Éxito", "Reporte creado correctamente.");
    } catch (error) {
      console.error("Error al crear reporte:", error);
      Alert.alert("Error", "No se pudo crear el reporte.");
    }
  };

  const cerrarReporte = async (id: string) => {
    Alert.alert(
      "Cerrar Reporte",
      "¿Estás seguro de que quieres marcar este reporte como resuelto?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Sí, cerrar",
          onPress: async () => {
            try {
              const ref = doc(db, "reportesMantenimiento", id);
              await updateDoc(ref, {
                estado: "resuelto",
                fechaCierre: Timestamp.now()
              });
            } catch (error) {
              console.error("Error al cerrar reporte:", error);
              Alert.alert("Error", "No se pudo cerrar el reporte.");
            }
          },
        },
      ]
    );
  };

  const getPrioridadColor = (prioridad: string = "media") => {
    switch (prioridad) {
      case "alta": return "#dc2626";
      case "media": return "#d97706";
      case "baja": return "#16a34a";
      default: return "#6b7280";
    }
  };

  const getEstadoColor = (estado: string = "pendiente") => {
    return estado === "resuelto" ? "#16a34a" : "#dc2626";
  };

  const getTipoProblemaIcon = (tipo: string = "general") => {
    const icons: { [key: string]: string } = {
      electrico: "flash",
      plomeria: "water",
      mobiliario: "chair",
      limpieza: "clean-hands",
      general: "build"
    };
    return icons[tipo] || "build";
  };

  const getTextoCapitalizado = (texto: string = "") => {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1e3a8a" />
        <Text style={styles.loadingText}>Cargando reportes...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.title}>Reportes de Mantenimiento</Text>
            <Text style={styles.subtitle}>Gestión desde recepción</Text>
          </View>
          <MaterialIcons name="handyman" size={32} color="#fff" />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1e3a8a']}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Botón Nuevo Reporte */}
        {!showForm && (
          <TouchableOpacity
            style={styles.nuevoReporteBtn}
            onPress={() => setShowForm(true)}
          >
            <MaterialIcons name="add-circle" size={24} color="#fff" />
            <Text style={styles.nuevoReporteText}>Nuevo Reporte</Text>
          </TouchableOpacity>
        )}

        {/* Formulario de Nuevo Reporte */}
        {showForm && (
          <View style={styles.formSection}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Nuevo Reporte</Text>
              <TouchableOpacity onPress={() => setShowForm(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Habitación</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.habitacionesContainer}
            >
              {habitaciones.map((hab) => (
                <TouchableOpacity
                  key={hab.id}
                  style={[
                    styles.habitacionChip,
                    formData.habitacion === hab.number && styles.habitacionChipSeleccionada,
                  ]}
                  onPress={() => setFormData({...formData, habitacion: hab.number})}
                >
                  <Text style={[
                    styles.habitacionChipText,
                    formData.habitacion === hab.number && styles.habitacionChipTextSeleccionada,
                  ]}>
                    {hab.number}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Tipo de Problema</Text>
            <View style={styles.tipoContainer}>
              {[
                { key: "electrico", label: "Eléctrico", icon: "flash" },
                { key: "plomeria", label: "Plomería", icon: "water" },
                { key: "mobiliario", label: "Mobiliario", icon: "chair" },
                { key: "limpieza", label: "Limpieza", icon: "clean-hands" },
                { key: "general", label: "General", icon: "build" }
              ].map((tipo) => (
                <TouchableOpacity
                  key={tipo.key}
                  style={[
                    styles.tipoChip,
                    formData.tipoProblema === tipo.key && styles.tipoChipSeleccionada,
                  ]}
                  onPress={() => setFormData({...formData, tipoProblema: tipo.key})}
                >
                  <MaterialIcons
                    name={tipo.icon as any}
                    size={16}
                    color={formData.tipoProblema === tipo.key ? "#fff" : "#6b7280"}
                  />
                  <Text style={[
                    styles.tipoText,
                    formData.tipoProblema === tipo.key && styles.tipoTextSeleccionada,
                  ]}>
                    {tipo.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Prioridad</Text>
            <View style={styles.prioridadContainer}>
              {["alta", "media", "baja"].map((nivel) => (
                <TouchableOpacity
                  key={nivel}
                  style={[
                    styles.prioridadChip,
                    formData.prioridad === nivel && { backgroundColor: getPrioridadColor(nivel) },
                  ]}
                  onPress={() => setFormData({...formData, prioridad: nivel})}
                >
                  <Text style={[
                    styles.prioridadText,
                    formData.prioridad === nivel && styles.prioridadTextSeleccionada,
                  ]}>
                    {getTextoCapitalizado(nivel)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Descripción del Problema</Text>
            <TextInput
              placeholder="Describe detalladamente el problema..."
              style={styles.input}
              multiline
              numberOfLines={4}
              value={formData.descripcion}
              onChangeText={(text) => setFormData({...formData, descripcion: text})}
              textAlignVertical="top"
            />

            <View style={styles.formActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowForm(false)}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.crearBtn,
                  (!formData.habitacion || !formData.descripcion.trim()) && styles.crearBtnDisabled
                ]}
                onPress={crearReporte}
                disabled={!formData.habitacion || !formData.descripcion.trim()}
              >
                <MaterialIcons name="check" size={20} color="#fff" />
                <Text style={styles.crearText}>Crear Reporte</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Lista de Reportes */}
        <View style={styles.reportesSection}>
          <Text style={styles.sectionTitle}>
            Reportes {reportes.filter(r => r.estado === "pendiente").length > 0 &&
              `(${reportes.filter(r => r.estado === "pendiente").length} pendientes)`
            }
          </Text>

          {reportes.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialIcons name="handyman" size={48} color="#d1d5db" />
              <Text style={styles.emptyText}>No hay reportes registrados</Text>
              <Text style={styles.emptySubtext}>
                Toca "Nuevo Reporte" para crear el primero
              </Text>
            </View>
          ) : (
            reportes.map((rep) => (
              <View key={rep.id} style={styles.reporteCard}>
                <View style={styles.reporteHeader}>
                  <View style={styles.reporteInfo}>
                    <View style={styles.reporteTitle}>
                      <MaterialIcons
                        name={getTipoProblemaIcon(rep.tipoProblema)}
                        size={20}
                        color="#4b5563"
                      />
                      <Text style={styles.habitacionText}>Habitación {rep.habitacion}</Text>
                    </View>
                    <View style={styles.estadoContainer}>
                      <View style={[styles.estadoDot, { backgroundColor: getEstadoColor(rep.estado) }]} />
                      <Text style={[styles.estado, { color: getEstadoColor(rep.estado) }]}>
                        {getTextoCapitalizado(rep.estado)}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.prioridadBadge, { backgroundColor: getPrioridadColor(rep.prioridad) }]}>
                    <Text style={styles.prioridadBadgeText}>
                      {getTextoCapitalizado(rep.prioridad).charAt(0)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.descripcion}>{rep.descripcion}</Text>

                <View style={styles.reporteFooter}>
                  <Text style={styles.fecha}>
                    {rep.fechaCreacion?.seconds ?
                      new Date(rep.fechaCreacion.seconds * 1000).toLocaleDateString('es-ES') :
                      'Fecha no disponible'
                    }
                  </Text>

                  {rep.estado !== "resuelto" && (
                    <TouchableOpacity
                      style={styles.cerrarBtn}
                      onPress={() => cerrarReporte(rep.id)}
                    >
                      <MaterialIcons name="check-circle" size={16} color="#fff" />
                      <Text style={styles.cerrarText}>Cerrar</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  loadingText: {
    marginTop: 12,
    color: "#64748b",
    fontSize: 16,
  },
  header: {
    backgroundColor: "#1e3a8a",
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#dbeafe",
  },
  scrollView: {
    flex: 1,
  },
  nuevoReporteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1e3a8a",
    margin: 20,
    padding: 16,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  nuevoReporteText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  formSection: {
    backgroundColor: '#fff',
    margin: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  formHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  habitacionesContainer: {
    marginBottom: 16,
  },
  habitacionChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  habitacionChipSeleccionada: {
    backgroundColor: '#1e3a8a',
  },
  habitacionChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  habitacionChipTextSeleccionada: {
    color: '#fff',
  },
  tipoContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  tipoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  tipoChipSeleccionada: {
    backgroundColor: '#1e3a8a',
  },
  tipoText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  tipoTextSeleccionada: {
    color: '#fff',
  },
  prioridadContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  prioridadChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  prioridadText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  prioridadTextSeleccionada: {
    color: '#fff',
  },
  input: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    fontSize: 14,
    color: '#374151',
    minHeight: 100,
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
    padding: 16,
    borderRadius: 12,
  },
  cancelText: {
    color: '#6b7280',
    fontWeight: '600',
    fontSize: 14,
  },
  crearBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1e3a8a',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  crearBtnDisabled: {
    backgroundColor: '#9ca3af',
  },
  crearText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  reportesSection: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#fff',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    marginTop: 4,
  },
  reporteCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  reporteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  reporteInfo: {
    flex: 1,
  },
  reporteTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  habitacionText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  estadoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  estadoDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  estado: {
    fontSize: 12,
    fontWeight: '600',
  },
  prioridadBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prioridadBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  descripcion: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    marginBottom: 16,
  },
  reporteFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fecha: {
    fontSize: 12,
    color: '#6b7280',
  },
  cerrarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: "#16a34a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  cerrarText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 12,
  },
  bottomSpace: {
    height: 20,
  },
});