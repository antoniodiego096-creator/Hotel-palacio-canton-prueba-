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
  Modal,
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
  query,
  where,
  orderBy,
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
  tecnicoAsignado?: string;
  tiempoEstimado?: string;
  materiales?: string[];
}

interface Habitacion {
  id: string;
  number: string;
  status: string;
  tipo: string;
}

export default function ReportesMantenimiento() {
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [habitaciones, setHabitaciones] = useState<Habitacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [activeFilter, setActiveFilter] = useState("todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [detalleModal, setDetalleModal] = useState(false);
  const [reporteSeleccionado, setReporteSeleccionado] = useState<Reporte | null>(null);

  const [formData, setFormData] = useState({
    habitacion: "",
    descripcion: "",
    prioridad: "media",
    tipoProblema: "general",
    tiempoEstimado: "",
    materiales: ""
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
      const q = query(collection(db, "reportesMantenimiento"), orderBy("fechaCreacion", "desc"));
      const snapshot = await getDocs(q);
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
          tecnicoAsignado: docData.tecnicoAsignado || "",
          tiempoEstimado: docData.tiempoEstimado || "",
          materiales: docData.materiales || [],
          fechaCreacion: docData.fechaCreacion,
          fechaCierre: docData.fechaCierre,
        } as Reporte;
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
        tiempoEstimado: formData.tiempoEstimado,
        materiales: formData.materiales ? formData.materiales.split(',').map(m => m.trim()) : [],
        creadoPor: user.uid,
        tecnicoAsignado: user.displayName || user.email,
        estado: "pendiente",
        fechaCreacion: Timestamp.now(),
      });

      // Reset form
      setFormData({
        habitacion: "",
        descripcion: "",
        prioridad: "media",
        tipoProblema: "general",
        tiempoEstimado: "",
        materiales: ""
      });
      setShowForm(false);

      Alert.alert("Éxito", "Reporte creado correctamente.");
    } catch (error) {
      console.error("Error al crear reporte:", error);
      Alert.alert("Error", "No se pudo crear el reporte.");
    }
  };

  const tomarReporte = async (id: string) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const ref = doc(db, "reportesMantenimiento", id);
      await updateDoc(ref, {
        estado: "en_progreso",
        tecnicoAsignado: user.displayName || user.email,
        fechaInicio: Timestamp.now()
      });

      Alert.alert("Éxito", "Reporte asignado correctamente.");
    } catch (error) {
      console.error("Error tomando reporte:", error);
      Alert.alert("Error", "No se pudo asignar el reporte.");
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
    switch (estado) {
      case "resuelto": return "#16a34a";
      case "en_progreso": return "#2563eb";
      case "pendiente": return "#dc2626";
      default: return "#6b7280";
    }
  };

  const getEstadoIcon = (estado: string = "pendiente") => {
    switch (estado) {
      case "resuelto": return "check-circle";
      case "en_progreso": return "build";
      case "pendiente": return "schedule";
      default: return "help";
    }
  };

  const getTipoProblemaIcon = (tipo: string = "general") => {
    const icons: { [key: string]: string } = {
      electrico: "flash",
      plomeria: "water",
      mobiliario: "chair",
      climatizacion: "ac-unit",
      electronico: "tv",
      general: "build"
    };
    return icons[tipo] || "build";
  };

  const getTextoCapitalizado = (texto: string = "") => {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  };

  const verDetalle = (reporte: Reporte) => {
    setReporteSeleccionado(reporte);
    setDetalleModal(true);
  };

  // Filtrar reportes
  const reportesFiltrados = reportes.filter(reporte => {
    const matchesFilter = activeFilter === "todos" || reporte.estado === activeFilter;
    const matchesSearch = searchQuery === "" ||
      reporte.habitacion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reporte.descripcion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reporte.tipoProblema.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const stats = {
    total: reportes.length,
    pendientes: reportes.filter(r => r.estado === "pendiente").length,
    enProgreso: reportes.filter(r => r.estado === "en_progreso").length,
    resueltos: reportes.filter(r => r.estado === "resuelto").length,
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
            <Text style={styles.title}>Centro de Mantenimiento</Text>
            <Text style={styles.subtitle}>Gestión técnica especializada</Text>
          </View>
          <MaterialIcons name="engineering" size={32} color="#fff" />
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
        {/* Estadísticas Rápidas */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <MaterialIcons name="list-alt" size={24} color="#1e3a8a" />
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <MaterialIcons name="schedule" size={24} color="#dc2626" />
            <Text style={styles.statNumber}>{stats.pendientes}</Text>
            <Text style={styles.statLabel}>Pendientes</Text>
          </View>
          <View style={styles.statCard}>
            <MaterialIcons name="build" size={24} color="#2563eb" />
            <Text style={styles.statNumber}>{stats.enProgreso}</Text>
            <Text style={styles.statLabel}>En Progreso</Text>
          </View>
          <View style={styles.statCard}>
            <MaterialIcons name="check-circle" size={24} color="#16a34a" />
            <Text style={styles.statNumber}>{stats.resueltos}</Text>
            <Text style={styles.statLabel}>Resueltos</Text>
          </View>
        </View>

        {/* Barra de Búsqueda */}
        <View style={styles.searchSection}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#6b7280" />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por habitación, problema..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={20} color="#6b7280" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Filtros */}
        <View style={styles.filtersContainer}>
          <Text style={styles.filtersTitle}>Filtrar por estado:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.filtersRow}>
              {["todos", "pendiente", "en_progreso", "resuelto"].map((filtro) => (
                <TouchableOpacity
                  key={filtro}
                  style={[
                    styles.filterChip,
                    activeFilter === filtro && styles.filterChipActive
                  ]}
                  onPress={() => setActiveFilter(filtro)}
                >
                  <Text style={[
                    styles.filterChipText,
                    activeFilter === filtro && styles.filterChipTextActive
                  ]}>
                    {filtro === "todos" ? "Todos" : getTextoCapitalizado(filtro.replace('_', ' '))}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* Botón Nuevo Reporte */}
        {!showForm && (
          <TouchableOpacity
            style={styles.nuevoReporteBtn}
            onPress={() => setShowForm(true)}
          >
            <MaterialIcons name="add-task" size={24} color="#fff" />
            <Text style={styles.nuevoReporteText}>Nuevo Reporte Técnico</Text>
          </TouchableOpacity>
        )}

        {/* Formulario de Nuevo Reporte */}
        {showForm && (
          <View style={styles.formSection}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Nuevo Reporte Técnico</Text>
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
                { key: "climatizacion", label: "Climatización", icon: "ac-unit" },
                { key: "electronico", label: "Electrónico", icon: "tv" },
                { key: "mobiliario", label: "Mobiliario", icon: "chair" },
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

            <Text style={styles.label}>Tiempo Estimado</Text>
            <TextInput
              placeholder="Ej: 2 horas, 1 día..."
              style={styles.input}
              value={formData.tiempoEstimado}
              onChangeText={(text) => setFormData({...formData, tiempoEstimado: text})}
            />

            <Text style={styles.label}>Materiales Necesarios</Text>
            <TextInput
              placeholder="Separados por comas (ej: cable, llave, tornillos)"
              style={styles.input}
              value={formData.materiales}
              onChangeText={(text) => setFormData({...formData, materiales: text})}
            />

            <Text style={styles.label}>Descripción Detallada</Text>
            <TextInput
              placeholder="Describe el problema técnico en detalle..."
              style={[styles.input, styles.textArea]}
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
                <MaterialIcons name="engineering" size={20} color="#fff" />
                <Text style={styles.crearText}>Crear Reporte</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Lista de Reportes */}
        <View style={styles.reportesSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Reportes Técnicos ({reportesFiltrados.length})
            </Text>
            <Text style={styles.sectionSubtitle}>
              {activeFilter !== "todos" && `Filtro: ${getTextoCapitalizado(activeFilter.replace('_', ' '))}`}
            </Text>
          </View>

          {reportesFiltrados.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialIcons name="engineering" size={64} color="#d1d5db" />
              <Text style={styles.emptyTitle}>No hay reportes técnicos</Text>
              <Text style={styles.emptySubtext}>
                {searchQuery || activeFilter !== "todos"
                  ? "No se encontraron reportes con los filtros aplicados"
                  : "Crea el primer reporte técnico usando el botón de arriba"
                }
              </Text>
            </View>
          ) : (
            reportesFiltrados.map((rep) => (
              <TouchableOpacity
                key={rep.id}
                style={styles.reporteCard}
                onPress={() => verDetalle(rep)}
              >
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
                      <MaterialIcons
                        name={getEstadoIcon(rep.estado)}
                        size={16}
                        color={getEstadoColor(rep.estado)}
                      />
                      <Text style={[styles.estado, { color: getEstadoColor(rep.estado) }]}>
                        {getTextoCapitalizado(rep.estado.replace('_', ' '))}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.prioridadBadge, { backgroundColor: getPrioridadColor(rep.prioridad) }]}>
                    <Text style={styles.prioridadBadgeText}>
                      {getTextoCapitalizado(rep.prioridad)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.descripcion} numberOfLines={2}>
                  {rep.descripcion}
                </Text>

                {rep.tecnicoAsignado && (
                  <View style={styles.tecnicoSection}>
                    <MaterialIcons name="person" size={14} color="#6b7280" />
                    <Text style={styles.tecnicoText}>Asignado a: {rep.tecnicoAsignado}</Text>
                  </View>
                )}

                <View style={styles.reporteFooter}>
                  <Text style={styles.fecha}>
                    {rep.fechaCreacion?.seconds ?
                      new Date(rep.fechaCreacion.seconds * 1000).toLocaleDateString('es-ES') :
                      'Fecha no disponible'
                    }
                  </Text>

                  <View style={styles.actionsContainer}>
                    {rep.estado === "pendiente" && (
                      <TouchableOpacity
                        style={styles.tomarBtn}
                        onPress={() => tomarReporte(rep.id)}
                      >
                        <MaterialIcons name="play-arrow" size={16} color="#fff" />
                        <Text style={styles.tomarText}>Tomar</Text>
                      </TouchableOpacity>
                    )}

                    {rep.estado === "en_progreso" && (
                      <TouchableOpacity
                        style={styles.cerrarBtn}
                        onPress={() => cerrarReporte(rep.id)}
                      >
                        <MaterialIcons name="check" size={16} color="#fff" />
                        <Text style={styles.cerrarText}>Cerrar</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={styles.detalleBtn}
                      onPress={() => verDetalle(rep)}
                    >
                      <MaterialIcons name="visibility" size={16} color="#1e3a8a" />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* Modal de Detalle */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={detalleModal}
        onRequestClose={() => setDetalleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {reporteSeleccionado && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Detalle del Reporte</Text>
                  <TouchableOpacity onPress={() => setDetalleModal(false)}>
                    <Ionicons name="close" size={24} color="#64748b" />
                  </TouchableOpacity>
                </View>

                <View style={styles.detalleSection}>
                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Habitación:</Text>
                    <Text style={styles.detalleValue}>{reporteSeleccionado.habitacion}</Text>
                  </View>

                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Tipo:</Text>
                    <View style={styles.tipoBadge}>
                      <MaterialIcons
                        name={getTipoProblemaIcon(reporteSeleccionado.tipoProblema)}
                        size={16}
                        color="#fff"
                      />
                      <Text style={styles.tipoBadgeText}>
                        {getTextoCapitalizado(reporteSeleccionado.tipoProblema)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Prioridad:</Text>
                    <View style={[styles.prioridadBadge, { backgroundColor: getPrioridadColor(reporteSeleccionado.prioridad) }]}>
                      <Text style={styles.prioridadBadgeText}>
                        {getTextoCapitalizado(reporteSeleccionado.prioridad)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleLabel}>Estado:</Text>
                    <View style={styles.estadoContainer}>
                      <MaterialIcons
                        name={getEstadoIcon(reporteSeleccionado.estado)}
                        size={16}
                        color={getEstadoColor(reporteSeleccionado.estado)}
                      />
                      <Text style={[styles.estado, { color: getEstadoColor(reporteSeleccionado.estado) }]}>
                        {getTextoCapitalizado(reporteSeleccionado.estado.replace('_', ' '))}
                      </Text>
                    </View>
                  </View>

                  {reporteSeleccionado.tecnicoAsignado && (
                    <View style={styles.detalleRow}>
                      <Text style={styles.detalleLabel}>Técnico:</Text>
                      <Text style={styles.detalleValue}>{reporteSeleccionado.tecnicoAsignado}</Text>
                    </View>
                  )}

                  {reporteSeleccionado.tiempoEstimado && (
                    <View style={styles.detalleRow}>
                      <Text style={styles.detalleLabel}>Tiempo Estimado:</Text>
                      <Text style={styles.detalleValue}>{reporteSeleccionado.tiempoEstimado}</Text>
                    </View>
                  )}

                  {reporteSeleccionado.materiales && reporteSeleccionado.materiales.length > 0 && (
                    <View style={styles.detalleRow}>
                      <Text style={styles.detalleLabel}>Materiales:</Text>
                      <View style={styles.materialesContainer}>
                        {reporteSeleccionado.materiales.map((material, index) => (
                          <View key={index} style={styles.materialChip}>
                            <Text style={styles.materialText}>{material}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  <View style={styles.descripcionCompleta}>
                    <Text style={styles.detalleLabel}>Descripción:</Text>
                    <Text style={styles.descripcionText}>{reporteSeleccionado.descripcion}</Text>
                  </View>

                  <View style={styles.fechasContainer}>
                    <Text style={styles.fechaLabel}>
                      Creado: {reporteSeleccionado.fechaCreacion?.seconds ?
                        new Date(reporteSeleccionado.fechaCreacion.seconds * 1000).toLocaleString('es-ES') :
                        'Fecha no disponible'
                      }
                    </Text>
                    {reporteSeleccionado.fechaCierre && (
                      <Text style={styles.fechaLabel}>
                        Cerrado: {new Date(reporteSeleccionado.fechaCierre.seconds * 1000).toLocaleString('es-ES')}
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.modalActions}>
                  {reporteSeleccionado.estado === "pendiente" && (
                    <TouchableOpacity
                      style={styles.tomarBtn}
                      onPress={() => {
                        tomarReporte(reporteSeleccionado.id);
                        setDetalleModal(false);
                      }}
                    >
                      <MaterialIcons name="play-arrow" size={20} color="#fff" />
                      <Text style={styles.tomarText}>Tomar Reporte</Text>
                    </TouchableOpacity>
                  )}

                  {reporteSeleccionado.estado === "en_progreso" && (
                    <TouchableOpacity
                      style={styles.cerrarBtn}
                      onPress={() => {
                        cerrarReporte(reporteSeleccionado.id);
                        setDetalleModal(false);
                      }}
                    >
                      <MaterialIcons name="check" size={20} color="#fff" />
                      <Text style={styles.cerrarText}>Cerrar Reporte</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setDetalleModal(false)}
                  >
                    <Text style={styles.cancelText}>Cerrar</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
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
  // Estadísticas
  statsContainer: {
    flexDirection: "row",
    padding: 20,
    gap: 12,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1e293b",
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
  },
  // Búsqueda
  searchSection: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    padding: 16,
    fontSize: 16,
  },
  // Filtros
  filtersContainer: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  filtersTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  filterChipActive: {
    backgroundColor: '#1e3a8a',
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  // Botón principal
  nuevoReporteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#059669",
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
  // Formulario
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
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    fontSize: 14,
    color: '#374151',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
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
    backgroundColor: '#059669',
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
  // Lista de reportes
  reportesSection: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 4,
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
  emptyTitle: {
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
  estado: {
    fontSize: 12,
    fontWeight: '600',
  },
  prioridadBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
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
    marginBottom: 8,
  },
  tecnicoSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  tecnicoText: {
    fontSize: 12,
    color: '#6b7280',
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
  actionsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  tomarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: "#2563eb",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  tomarText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 12,
  },
  cerrarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: "#059669",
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
  detalleBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  bottomSpace: {
    height: 20,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '100%',
    maxWidth: 500,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  detalleSection: {
    padding: 20,
  },
  detalleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  detalleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  detalleValue: {
    fontSize: 14,
    color: '#6b7280',
  },
  tipoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e3a8a',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  tipoBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  materialesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  materialChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  materialText: {
    fontSize: 12,
    color: '#374151',
  },
  descripcionCompleta: {
    marginBottom: 16,
  },
  descripcionText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    marginTop: 4,
  },
  fechasContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  fechaLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    gap: 12,
  },
});