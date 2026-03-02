// src/middlewares/error.middleware.js
export default (err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    message: 'Internal Server Error',
    error: err.message,
  });
};
