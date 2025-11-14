import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";

export default function HomeMantenimiento() {
  return (
    <View style={styles.container}>
      <Image
                source={require("../../../assets/images/hotel-icon.png")}

        style={styles.image}
      />
      <Text style={styles.title}>Bienvenido(a)</Text>
      <Text style={styles.subtitle}>Panel de Mantenimiento</Text>
      <Text style={styles.text}>
        Desde aquí puedes gestionar los reportes de mantenimiento, revisar las
        áreas pendientes, registrar reparaciones y actualizar el estado de los
        equipos e instalaciones del hotel.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f0f4f8",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  image: {
    width: 120,
    height: 120,
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#003366",
  },
  subtitle: {
    fontSize: 18,
    color: "#007acc",
    marginBottom: 10,
  },
  text: {
    textAlign: "center",
    color: "#444",
    fontSize: 15,
  },
});
