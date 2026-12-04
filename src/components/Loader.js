import React from "react";
import { Box, CircularProgress, Typography } from "@mui/material";

const Loader = () => {
  return (
    <Box
      display="flex"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
      minHeight="65vh"
      bgcolor="#fbf8f3"
    >
      <CircularProgress size={48} thickness={4} sx={{ color: "#ff633e" }} />
      <Typography variant="body1" sx={{ marginTop: 2, color: "#6c635c", fontWeight: 600 }}>
        Loading...
      </Typography>
    </Box>
  );
};

export default Loader;
