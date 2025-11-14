import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";

export default function HomeEncargada() {
  return (
    <View style={styles.container}>
      <Image
               source={require("../../../assets/images/hotel-icon.png")}

        style={styles.image}
      />
      <Text style={styles.title}>Bienvenida</Text>
      <Text style={styles.subtitle}>Panel de Encargada</Text>
      <Text style={styles.text}>
        Desde este panel puedes supervisar las actividades del personal, revisar
        reportes de limpieza y mantenimiento, gestionar inventarios y asegurar
        el correcto funcionamiento de las áreas del hotel.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9f9fb",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  image: {
    width: 130,
    height: 130,
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#4a148c", // tono elegante violeta oscuro
  },
  subtitle: {
    fontSize: 18,
    color: "#7b1fa2",
    marginBottom: 10,
  },
  text: {
    textAlign: "center",
    color: "#555",
    fontSize: 15,
  },
});
